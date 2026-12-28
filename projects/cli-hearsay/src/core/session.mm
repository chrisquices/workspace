#include "audio.hpp"
#include "models.hpp"
#include "mp3.hpp"
#include "dictation.hpp"
#include "zipformer.hpp"
#include <mach/mach.h>
#include <set>
#include <csignal>
#include <semaphore>
#include <stdexcept>
#include <utility>
#include <unistd.h>

namespace hearsay {

using Token = std::shared_ptr<Cancel>;
using std::runtime_error;
using Turn = int64_t;

struct CommandModels {
    Semantic semantic;
    Zipformer zipformer;
    explicit CommandModels(const Assets& assets) : semantic(assets), zipformer(assets) {}
};

struct Transcription {
    Transcript whisper;
    Zipformer::Stream stream;
};

struct Decoded {
    string text;
    std::optional<Match> match;
    double matchingSeconds = 0, streamSeconds = 0;
    bool fromZipformer = false;
};

static NSNumber *millis(double started) { return @(llround((now() - started) * 1000)); }

static void sendEvent(NSString *event, Turn turn = 0, NSDictionary *fields = nil) {
    NSMutableDictionary *json = [@{@"event":event} mutableCopy];
    if (turn) json[@"turn"] = @(turn);
    if (fields) [json addEntriesFromDictionary:fields];
    auto line = [NSJSONSerialization dataWithJSONObject:json options:NSJSONWritingWithoutEscapingSlashes error:nil];
    if (!line) {
        writeResponse(nullptr, {{"id", "serialization-error"}, {"message", "Cannot encode session event."}});
        return;
    }
    const auto *bytes = static_cast<const char *>(line.bytes);
    writeResponse(nlohmann::json::parse(bytes, bytes + line.length));
}

static void errorEvent(const string& reason, Turn turn = 0) {
    nlohmann::json error{{"id", "session-error"}, {"message", reason.empty() ? "Unknown error" : reason}};
    if (turn) error["turn"] = turn;
    writeResponse(nullptr, std::move(error));
}

struct Reply {
    Turn turn;
    Token token = std::make_shared<Cancel>();
    // Limit how far Qwen can run ahead of the speakers for long messages.
    using Slots = std::counting_semaphore<>;
    std::shared_ptr<Slots> slots = std::make_shared<Slots>(32);
    std::shared_ptr<MP3> mp3;
    string saveDirectory;
    double requested, generationSeconds = 0;
    size_t frames = 0, jobs = 0;
    bool finished = false, speaking = false;
    Reply(Turn value, double began) : turn(value), requested(began) {}
};

// Session state, commands, voice detection and playback callbacks all run
// on the main queue. Only the serial model queue runs speech recognition,
// semantic ranking and synthesis.
class Session {
    Options options;
    Assets assets;
    double started;
    void (*releaseFiles)();
    dispatch_queue_t inference = dispatch_queue_create("hearsay.inference",
        dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
    dispatch_queue_t saves = nullptr;
    dispatch_source_t input = nullptr, interruptSignal = nullptr, terminateSignal = nullptr;
    std::unique_ptr<Model> model;
    std::unique_ptr<Detector> detector;
    AudioIO audio;
    Dictation dictation;
    dispatch_source_t timeoutTimer=nullptr;
    std::unique_ptr<CommandModels> commandModels;
    bool wantDictation=false, configuring=false, turnDictation=false;
    uint64_t commandGeneration=1, dictationGeneration=0, turnMode=0, turnCommands=0;
    Turn dictationTurn=0;
    Focus turnFocus;
    Token lifetime=std::make_shared<Cancel>();
    Desktop desktop{[this](Json data) {
        if (data.contains("error")) return errorEvent(data.at("error").get<string>(),data.value("turn",Turn{}));
        if (!options.diagnostics) data.erase("execution_ms");
        emit(std::move(data));
    }};
    std::unique_ptr<Reply> reply;
    Token session = std::make_shared<Cancel>(), preview;
    std::shared_ptr<Transcription> transcription;
    bool listening = false, closed = true, quitting = false, requesting = false;
    bool skippingLine = false;
    string line, lastPreview;
    size_t nextPreview = 0;
    Turn turn = 0;

    void shutdown(int code) {
        if (quitting) return;
        quitting = true;
        lifetime->requested=true;
        cancelActions();
        if (input) dispatch_source_cancel(input);
        stop(false);
        dispatch_async(inference, ^{
            commandModels.reset();
            model.reset();
            // Let already completed turns publish their paths before shutdown.
            if (saves) dispatch_sync(saves, ^{});
            dispatch_async(dispatch_get_main_queue(), ^{
                sendEvent(@"shutdown");
                exit(code);
            });
        });
    }

    void readInput() {
        char buffer[8192];
        ssize_t n = read(STDIN_FILENO, buffer, sizeof(buffer));
        if (n < 0 && (errno == EINTR || errno == EAGAIN)) return;
        if (n < 0) {
            errorEvent("Unable to read stdin");
            shutdown(1);
            return;
        }
        if (!n) {
            if (!line.empty() && !skippingLine) command();
            shutdown(0);
            return;
        }
        for (ssize_t i = 0; i < n && !quitting; ++i) {
            if (buffer[i] == '\n') {
                if (!line.empty() && !skippingLine) command();
                line.clear();
                skippingLine = false;
            } else if (!skippingLine) {
                if (line.size() == 65536) {
                    errorEvent("JSON line exceeds 65536 bytes");
                    skippingLine = true;
                } else line.push_back(buffer[i]);
            }
        }
    }

    void emit(Json event) const {
        if (options.diagnostics) {
            task_vm_info_data_t info{};
            mach_msg_type_number_t size=TASK_VM_INFO_COUNT;
            if (task_info(mach_task_self(),TASK_VM_INFO,(task_info_t)&info,&size)==KERN_SUCCESS)
                event["physical_bytes"]=info.phys_footprint;
        }
        writeResponse(std::move(event));
    }

    void state(const string& name) {
        auto data=options.describe();
        data.update(desktop.status());
        data["event"]=name;
        data["listening"]=listening;
        data["dictating"]=dictation.active;
        data["speaking"]=reply && reply->speaking;
        data["configuring"]=configuring;
        if (options.diagnostics && options.commands) {
            data["commands-decoder"]=Zipformer::method;
            data["commands-beam-width"]=Zipformer::paths;
        }
        if (name=="ready" && options.diagnostics) data["startup_ms"]=(now()-started)*1000;
        emit(std::move(data));
    }

    void interrupt() {
        if (reply) {
            cancelReply(true);
            if (!listening) audio.close();
        } else {
            if (!detector->recording()) closed=true;
            sendEvent(@"interrupted",turn);
        }
    }

    void cancelActions() {
        ++commandGeneration;
        desktop.cancel();
    }

    void endDictation(const string& reason) {
        wantDictation=false;
        if (!dictation.active) {
            if (reason=="requested") {
                ++dictationGeneration; // Invalidate a pending spoken activation.
                emit({{"event","dictation_stopped"},{"reason",reason}});
            }
            return;
        }
        ++dictationGeneration;
        dictationTurn=0;
        dictation={};
        if (timeoutTimer) dispatch_source_cancel(timeoutTimer);
        timeoutTimer=nullptr;
        emit({{"event","dictation_stopped"},{"reason",reason}});
    }

    void armTimeout() {
        if (!dictation.active || !timeoutTimer) return;
        if (!dictation.quietSince) {
            dispatch_source_set_timer(timeoutTimer,DISPATCH_TIME_FOREVER,DISPATCH_TIME_FOREVER,0);
            return;
        }
        double seconds=std::max(0.,options.timeout.value()-(now()-dictation.quietSince));
        dispatch_source_set_timer(timeoutTimer,dispatch_time(DISPATCH_TIME_NOW,int64_t(seconds*NSEC_PER_SEC)),
                                  DISPATCH_TIME_FOREVER,NSEC_PER_MSEC*10);
    }

    void enterDictation() {
        if (!options.dictation) throw runtime_error("Dictation is disabled.");
        if (dictation.active) return;
        requireAccessibility();
        if (!listening) {
            wantDictation=true;
            try { start(); }
            catch (...) { wantDictation=false; throw; }
            return;
        }
        wantDictation=false;
        cancelActions();
        if (reply) interrupt();
        dictation.active=true;
        dictation.quietSince=now();
        auto ticket=++dictationGeneration;
        timeoutTimer=dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER,0,0,dispatch_get_main_queue());
        dispatch_source_set_event_handler(timeoutTimer,^{
            if (ticket==dictationGeneration && dictation.quietSince && !detector->recording())
                endDictation("silence");
        });
        armTimeout();
        dispatch_resume(timeoutTimer);
        sendEvent(@"dictation_started");
    }

    void applyOptions(const Options& next) {
        if (!next.dictation && options.dictation) endDictation("disabled");
        options=next;
        armTimeout();
        configuring=false;
        state("configured");
    }

    void configure(const Json& fields) {
        if (configuring) throw runtime_error("Wait for the configured event.");
        Options next(fields,&options);
        bool speechChanged=next.speech!=options.speech || (next.speech && next.voice!=options.voice);
        if (!speechChanged && next.commands==options.commands && next.temperature==options.temperature)
            return applyOptions(next);
        configuring=true;
        if (reply && speechChanged) interrupt();
        if (options.commands && !next.commands) cancelActions();
        auto old=options;
        auto token=lifetime;
        dispatch_async(inference,^{
            @autoreleasepool {
                try {
                    token->check();
                    std::unique_ptr<CommandModels> fresh;
                    if (next.commands && !old.commands) fresh=std::make_unique<CommandModels>(assets);
                    if (speechChanged) {
                        auto ready=std::make_unique<Model>(assets,next);
                        ready->warmup(assets,*token);
                        model=std::move(ready);
                    } else if (next.speech) model->setTemperature(next.temperature.value());
                    if (old.commands!=next.commands) commandModels=std::move(fresh);
                    if (!next.speech || !next.commands) mx::clear_cache();
                    dispatch_async(dispatch_get_main_queue(),^{
                        if (!quitting) applyOptions(next);
                    });
                } catch (const Cancel::Cancelled&) {
                } catch (const std::exception& e) {
                    string reason=e.what();
                    dispatch_async(dispatch_get_main_queue(),^{
                        configuring=false;
                        if (!quitting) errorEvent(reason);
                    });
                }
            }
        });
    }

    void completeMatch(const Match& match,const string& text,Focus focus,bool execute,Turn current,
                       double matchingSeconds,Json transcript) {
        if (!transcript.empty()) {
            transcript["recognized"]=bool(match.action);
            emit(std::move(transcript));
        }
        if (current && !options.commands) return;
        Json event{{"event",match.action?"command_matched":"command_unrecognized"},{"text",text}};
        if (current) event["turn"]=current;
        if (match.action) {
            event.update(match.action->describe());
            event["method"]="semantic";
        }
        if (options.diagnostics) {
            event["matching_ms"]=matchingSeconds*1000;
            event["normalized"]=match.normalized;
            event["diagnostics"]=match.diagnostics;
            event["application"]=focus.bundle;
        }
        emit(event);
        if (!execute || !match.action) return;
        const Action& action=*match.action;
        if (action.kind==Kind::Stop) {
            ++commandGeneration;
            if (reply && action.value.empty()) interrupt();
        }
        Json startedEvent{{"event","command_started"},{"command",action.id}};
        if (current) startedEvent["turn"]=current;
        emit(startedEvent);
        try {
            desktop.execute(action,focus,current);
        } catch (const std::exception& e) {
            startedEvent["event"]="command_cancelled";
            startedEvent["reason"]=e.what();
            emit(startedEvent);
            errorEvent(e.what(),current);
        }
    }

    void recognizeCommand(string text,bool execute) {
        if (!options.commands || configuring || dictation.active)
            throw runtime_error("Enable commands and leave dictation before matching.");
        const auto focus=frontmost();
        // Matching shares the serial model queue with transcription. Stopping
        // invalidates pending actions but a read-only match can finish on EOF.
        auto ticket=commandGeneration;
        auto token=session;
        dispatch_async(inference,^{
            if (execute && token->requested) return;
            try {
                if (!commandModels) throw runtime_error("Command models unavailable.");
                auto began=now();
                auto match=matchCommand(text,focus.bundle,commandModels->semantic,appInstalled);
                auto seconds=now()-began;
                dispatch_async(dispatch_get_main_queue(),^{
                    if (!execute || (!token->requested && ticket==commandGeneration && !quitting))
                        completeMatch(match,text,focus,execute,0,seconds,Json::object());
                });
            } catch (const std::exception& e) {
                string reason=e.what();
                dispatch_async(dispatch_get_main_queue(),^{
                    if (!execute || (!token->requested && ticket==commandGeneration)) errorEvent(reason);
                });
            }
        });
    }

    void command() {
        @autoreleasepool {
            Turn id=0;
            try {
                std::set<string> seen;
                auto obj=Json::parse(line,[&](int depth,Json::parse_event_t event,Json& item) {
                    if (depth>1 || (event==Json::parse_event_t::key && !seen.insert(item.get<string>()).second))
                        throw runtime_error("Expected unique, flat JSON fields.");
                    return true;
                });
                if (!obj.is_object() || !obj.contains("op") || !obj.at("op").is_string())
                    throw runtime_error("Expected a JSON object with a string op");
                const auto op=obj.at("op").get<string>();
                obj.erase("op");
                if (op=="configure") return configure(obj);
                bool speech=op=="speech-speak",finish=op=="speech-finish";
                bool command=op=="commands-match" || op=="commands-execute";
                for (auto& [key,value]:obj.items()) {
                    if ((speech || finish) && key=="turn") {
                        if (!value.is_number_integer() || value<1 || value>9007199254740991LL)
                            throw runtime_error("turn must be a positive integer");
                        id=value.get<Turn>();
                    } else if (!(key=="text" && (speech || command)))
                        throw runtime_error("Unexpected field for "+op+": "+key);
                }
                if (speech || command) {
                    if (!obj.contains("text") || !obj.at("text").is_string()) throw runtime_error(op+" expects text");
                    auto text=trim(obj.at("text").get<string>());
                    if (text.empty() || text.size()>8192 || text.find('\0')!=string::npos)
                        throw runtime_error(op+" expects 1 to 8192 bytes of UTF-8 text without NUL");
                    if (command) recognizeCommand(text,op=="commands-execute");
                    else speak(id,text);
                } else if (op=="mic-input-start") start();
                else if (op=="mic-input-stop") stop(true);
                else if (op=="dictation-start") enterDictation();
                else if (op=="dictation-stop") endDictation("requested");
                else if (op=="commands-list") {
                    auto list=commandCatalog();
                    list["event"]="commands_list";
                    emit(std::move(list));
                } else if (op=="commands-cancel") {
                    cancelActions();
                    sendEvent(@"commands_cancelled");
                } else if (op=="speech-interrupt") interrupt();
                else if (finish) {
                    if (!id || !reply || reply->turn!=id || reply->finished)
                        throw runtime_error("No matching open reply to finish");
                    reply->finished=true;
                    checkPlayback();
                } else if (op=="status") state("status");
                else if (op=="quit") shutdown(0);
                else throw runtime_error("Unknown operation: "+op);
            } catch (const std::exception& e) {
                errorEvent(e.what(),id);
            }
        }
    }

    void listen() {
        if (reply) cancelReply(true);
        try {
            audio.open(true);
            detector->reset();
            listening = true;
            if (wantDictation) enterDictation();
            sendEvent(@"listening", 0, @{@"echo_cancellation":@(audio.echoCancellation())});
        } catch (const std::exception& e) {
            audioFailure(e.what());
        }
    }

    void start() {
        if (listening) {
            sendEvent(@"listening", 0, @{@"echo_cancellation":@(audio.echoCancellation())});
            return;
        }
        if (requesting) return;
        auto status = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio];
        if (status == AVAuthorizationStatusAuthorized) return listen();
        if (status != AVAuthorizationStatusNotDetermined)
            throw runtime_error("Microphone access denied. Check Privacy & Security in System Settings.");
        requesting = true;
        auto token = session;
        sendEvent(@"requesting_microphone");
        [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL allowed) {
            dispatch_async(dispatch_get_main_queue(), ^{
                if (token->requested) return;
                requesting = false;
                if (allowed) listen();
                else { wantDictation=false; errorEvent("Microphone access denied. Check Privacy & Security in System Settings."); }
            });
        }];
    }

    void stop(bool notify) {
        endDictation("microphone stopped");
        requesting = listening = false;
        session->requested = true;
        if (preview) preview->requested = true;
        preview.reset();
        transcription.reset();
        if (reply) cancelReply(notify);
        audio.close();
        if (detector) detector->reset();
        closed = true;
        if (!quitting) session = std::make_shared<Cancel>();
        if (notify) sendEvent(@"idle");
    }

    void audioFailure(const string& reason) {
        errorEvent(reason, reply ? reply->turn : 0);
        stop(true);
    }

    void cancelReply(bool notify) {
        reply->token->requested = true;
        // Stopping the player discards its callbacks. Wake the sole producer
        // even when every slot belongs to a buffer that will never finish.
        reply->slots->release();
        audio.interrupt();
        detector->interrupted();
        if (notify) sendEvent(@"interrupted", reply->turn);
        reply.reset();
        closed = true;
    }

    void checkPlayback() {
        if (!reply || !reply->finished || reply->jobs || !audio.drained()) return;
        auto current = reply->turn;
        NSDictionary *metrics = options.diagnostics ? @{
            @"audio_ms":@(reply->frames / 24), @"generation_ms":@(llround(reply->generationSeconds * 1000)),
            @"elapsed_ms":millis(reply->requested)
        } : @{};
        if (reply->mp3) saveReply(current, reply->mp3, metrics);
        else sendEvent(@"playback_finished", current, metrics);
        closed = true;
        reply.reset();
        if (!listening) audio.close();
    }

    void saveReply(Turn current, std::shared_ptr<MP3> mp3, NSDictionary *metrics) {
        // Finalize after the last audio block. The next turn needn't wait for disk I/O.
        auto directory=reply->saveDirectory;
        dispatch_async(saves, ^{
            NSMutableDictionary *fields = [metrics mutableCopy];
            string problem;
            try {
                auto path = mp3->save(directory);
                fields[@"audio_path"] = @(path.c_str());
            } catch (const std::exception& e) {
                problem = e.what();
            }
            dispatch_async(dispatch_get_main_queue(), ^{
                if (!problem.empty()) errorEvent(problem, current);
                sendEvent(@"playback_finished", current, fields);
            });
        });
    }

    void receiveAudio(Token token, std::shared_ptr<Audio> part) {
        if (token->requested) return;
        try {
            audio.play(*part);
            if (listening) detector->queued(*part);
            reply->frames += part->size();
            if (!reply->speaking) {
                reply->speaking = true;
                sendEvent(@"speaking", reply->turn, options.diagnostics ? @{@"first_audio_ms":millis(reply->requested)} : nil);
            }
            if (auto mp3 = reply->mp3) {
                dispatch_async(saves, ^{
                    if (!token->requested) mp3->append(*part);
                });
            }
        } catch (const std::exception& e) { audioFailure(e.what()); }
    }

    void speak(Turn id, string text) {
        if (!options.speech || configuring) throw runtime_error("Wait for speech to be enabled.");
        if (dictation.active) throw runtime_error("Speech is paused during dictation.");
        if (requesting || detector->recording()) throw runtime_error("Wait for microphone setup or speech_ended");
        if (id && (id < turn || (id == turn && closed))) throw runtime_error("Stale or closed turn");
        if (reply && (!id || id != reply->turn || reply->finished))
            throw runtime_error("Finish or interrupt the current reply first");
        if (!reply) {
            auto began = now();
            if (!listening) audio.open(false);
            if (id) turn = id;
            else if (closed) ++turn;
            closed = false;
            reply = std::make_unique<Reply>(turn, began);
            if (!options.saveAudio.empty()) {
                reply->saveDirectory = options.saveAudio;
                reply->mp3 = std::make_shared<MP3>();
            }
            reply->finished = !id;
        }
        if (reply->jobs >= 64) throw runtime_error("Too many queued phrases");
        ++reply->jobs;
        auto token = reply->token;
        auto slots = reply->slots;
        auto current = reply->turn;
        dispatch_async(inference, ^{
            @autoreleasepool {
                if (token->requested) return;
                dispatch_async(dispatch_get_main_queue(), ^{
                    if (!token->requested) sendEvent(@"generating", current);
                });
                double begin = now();
                double waiting = 0;
                try {
                    model->speak(text, *token, [this, token, slots, &waiting](Audio&& data) {
                        auto waitStart = now();
                        slots->acquire();
                        waiting += now() - waitStart;
                        token->check();
                        auto part = std::make_shared<Audio>(std::move(data));
                        dispatch_async(dispatch_get_main_queue(), ^{ receiveAudio(token, part); });
                    });
                    auto elapsed = now() - begin - waiting;
                    dispatch_async(dispatch_get_main_queue(), ^{
                        if (token->requested) return;
                        --reply->jobs;
                        reply->generationSeconds += elapsed;
                        sendEvent(@"generation_finished", current, options.diagnostics ? @{@"generation_ms":@(llround(elapsed * 1000))} : nil);
                        checkPlayback();
                    });
                } catch (const Cancel::Cancelled&) {
                    // The main queue already stopped the player.
                } catch (const std::exception& e) {
                    string reason = e.what();
                    dispatch_async(dispatch_get_main_queue(), ^{
                        if (token->requested) return;
                        errorEvent(reason, current);
                        cancelReply(false);
                        if (!listening) audio.close();
                    });
                }
            }
        });
    }

    void transcriptResult(const Decoded& result,bool final,Turn current,size_t audioMs,double duration,
                          double queued,uint64_t mode,uint64_t commands,bool wasDictating,Focus focus) {
        if (mode!=dictationGeneration) return;
        const auto& text=result.text;
        if (!final && (text.empty() || text==lastPreview)) return;
        if (!final) lastPreview=text;
        Json event{{"event",final?"transcript_final":"transcript_partial"},{"turn",current},{"text",text}};
        if (options.diagnostics) {
            event["transcriber"]=result.fromZipformer ? "zipformer" : "whisper";
            if (result.streamSeconds>0) event["zipformer_ms"]=std::llround(result.streamSeconds*1000);
            event["audio_ms"]=audioMs;
            event["transcription_ms"]=std::llround(duration*1000);
            event["elapsed_ms"]=std::llround((now()-queued)*1000);
        }
        if (final && options.dictation && (wasDictating ? Dictation::phrase(text,"exit dictation")
                                                        : Dictation::phrase(text,"enter dictation"))) {
            event["recognized"]=true;
            emit(event);
            if (wasDictating) endDictation("phrase");
            else enterDictation();
            return;
        }
        if (wasDictating) {
            if (final) event["recognized"]=false;
            emit(event);
            // Inference is serial, but the next utterance can start before
            // the previous final arrives. Reset the written prefix only here.
            if (dictationTurn!=current) {
                dictation.begin(focus);
                dictationTurn=current;
            }
            auto delta=dictation.update(text,final);
            if (!delta.empty()) {
                insertText(delta,focus);
                emit({{"event","dictation_updated"},{"turn",current},{"text",delta},{"final",final}});
            }
        } else if (result.match && commands==commandGeneration && options.commands &&
                   !configuring && !dictation.active) {
            completeMatch(*result.match,text,focus,true,current,result.matchingSeconds,std::move(event));
        } else {
            if (final) event["recognized"]=false;
            emit(event);
        }
    }

    void transcribe(bool final) {
        auto mode=turnMode;
        auto commands=turnCommands;
        auto focus=turnFocus;
        bool wasDictating=turnDictation;
        auto token = final ? session : (preview = std::make_shared<Cancel>());
        auto progress = transcription;
        const auto count = detector->sampleCount();
        const auto audioMs = count / 16;
        const bool command = commands && !wasDictating && commands==commandGeneration;
        // For long speech, keep Whisper's rolling window and prefix retirement.
        const bool stream = command && count <= 30 * 16000;
        if (!final) nextPreview = count + (stream ? Zipformer::stride : (wasDictating ? 8000 : 19200));
        if (command && final) focus=frontmost();
        const bool canEnter = options.dictation;
        // Preview jobs never overlap. A final pass can follow a cancelled
        // preview, so leave its progress untouched until the queue catches up.
        auto samples = std::make_shared<Audio>(final ? detector->takeAudio() :
            detector->preview(std::exchange(progress->whisper.samples, 0),
                              stream ? progress->stream.samples : 0));
        if (final) transcription.reset();
        auto current = turn;
        double queued = now();
        dispatch_async(inference, ^{
            @autoreleasepool {
                if (token->requested) return;
                double begin = now();
                Decoded result;
                string problem;
                try {
                    auto matchFinal=[&] {
                        if (!final || !command || !commandModels || result.text.empty() ||
                            (canEnter && Dictation::phrase(result.text,"enter dictation"))) return;
                        auto started=now();
                        result.match=matchCommand(result.text,focus.bundle,commandModels->semantic,appInstalled);
                        result.matchingSeconds+=now()-started;
                        token->check();
                    };
                    if (stream && commandModels) {
                        // The serial queue may just have finished a cancelled preview.
                        // Its frames are already in the beam. Feed only the remaining tail.
                        auto chunk=std::span<const float>(*samples);
                        if (final) {
                            if (progress->stream.samples>chunk.size()) throw runtime_error("Invalid final command offset");
                            chunk=chunk.subspan(progress->stream.samples);
                        }
                        result.text=commandModels->zipformer.decode(progress->stream,chunk,final);
                        result.streamSeconds=progress->stream.seconds;
                        result.fromZipformer=true;
                        token->check();
                        matchFinal();
                        // Zipformer is uncased. Let Whisper recover original text
                        // for literal payloads and retry uncertain recognition.
                        if (final && !(canEnter && Dictation::phrase(result.text,"enter dictation"))) {
                            result.fromZipformer=result.match && result.match->action &&
                                result.match->action->kind!=Kind::Type && result.match->action->kind!=Kind::Search;
                        }
                    }
                    if (!result.fromZipformer) {
                        result.match.reset();
                        result.text=model->transcribe(*samples,*token,progress->whisper,final && command);
                        matchFinal();
                    }
                }
                catch (const Cancel::Cancelled&) { return; }
                catch (const std::exception& e) { problem = e.what(); }
                double duration = now() - begin - result.matchingSeconds;
                dispatch_async(dispatch_get_main_queue(), ^{
                    if (token->requested) return;
                    if (!final) preview.reset();
                    if (!problem.empty()) {
                        errorEvent(problem, current);
                        return;
                    }
                    try {
                        transcriptResult(result,final,current,audioMs,duration,queued,mode,commands,wasDictating,focus);
                    } catch (const std::exception& e) {
                        if (wasDictating) endDictation("insertion failed");
                        errorEvent(e.what(),current);
                    }
                });
            }
        });
    }

    void microphone(Detector::Frame data) {
        auto decision = detector->process(data);
        switch (decision) {
            case Detector::Action::hold: audio.hold(true); break;
            case Detector::Action::resume: audio.hold(false); break;
            case Detector::Action::started:
                if (reply) cancelReply(true);
                else audio.hold(false);
                ++turn;
                closed = false;
                turnMode=dictationGeneration;
                // Don't execute speech recorded while commands were off, or
                // queued before commands-cancel invalidated that utterance.
                turnCommands=options.commands && !configuring ? commandGeneration : 0;
                turnDictation=dictation.active;
                // Use the mode at speech onset for the entire utterance.
                detector->setSilence(turnCommands && !turnDictation ? options.commandSilenceMs.value() : options.silenceMs);
                turnFocus=turnDictation ? frontmost() : Focus{};
                if (turnDictation) {
                    dictation.quietSince=0;
                    armTimeout();
                }
                transcription = std::make_shared<Transcription>();
                lastPreview.clear();
                nextPreview = turnDictation ? 8000 : (turnCommands ? Zipformer::firstChunk : 16000);
                sendEvent(@"speech_started", turn);
                break;
            case Detector::Action::ended:
                if (preview) preview->requested = true;
                preview.reset();
                if (dictation.active) { dictation.quietSince=now(); armTimeout(); }
                sendEvent(@"speech_ended", turn);
                transcribe(true);
                break;
            case Detector::Action::none: break;
        }
        if (detector->recording() && !preview && detector->sampleCount() >= nextPreview) transcribe(false);
    }

    dispatch_source_t onSignal(int number) {
        signal(number, SIG_IGN);
        auto s = dispatch_source_create(DISPATCH_SOURCE_TYPE_SIGNAL, number, 0, dispatch_get_main_queue());
        dispatch_source_set_event_handler(s, ^{ shutdown(0); });
        dispatch_resume(s);
        return s;
    }

public:
    Session(const Options& config, Assets data, double time, void (*release)())
        : options(config), assets(data), started(time), releaseFiles(release) {}

    void launch() {
        saves = dispatch_queue_create("hearsay.mp3",
            dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL_WITH_AUTORELEASE_POOL,
                                                    QOS_CLASS_UTILITY, 0));
        interruptSignal = onSignal(SIGINT);
        terminateSignal = onSignal(SIGTERM);
        audio.frame = [this](Detector::Frame frame) { microphone(frame); };
        audio.failed = [this](const string& message) { audioFailure(message); };
        audio.played = [this] {
            if (listening) detector->played();
            if (reply) reply->slots->release();
            checkPlayback();
        };
        detector = std::make_unique<Detector>(assets.silero, options.silenceMs);
        auto token=lifetime;
        dispatch_async(inference, ^{
            @autoreleasepool {
                try {
                    model = std::make_unique<Model>(assets, options);
                    model->warmup(assets,*token);
                    if (options.commands) commandModels=std::make_unique<CommandModels>(assets);
                    releaseFiles();
                    dispatch_async(dispatch_get_main_queue(), ^{
                        if (quitting) return;
                        state("ready");
                        input = dispatch_source_create(DISPATCH_SOURCE_TYPE_READ, STDIN_FILENO, 0,
                                                       dispatch_get_main_queue());
                        dispatch_source_set_event_handler(input, ^{ readInput(); });
                        dispatch_resume(input);
                    });
                } catch (const Cancel::Cancelled&) {
                } catch (const std::exception& e) {
                    string reason = e.what();
                    dispatch_async(dispatch_get_main_queue(), ^{
                        errorEvent(reason);
                        shutdown(1);
                    });
                }
            }
        });
    }
};

}  // namespace hearsay

extern "C" int hearsay_run(const std::string& fields, const hearsay::Assets& assets,
                           double started, void (*releaseFiles)()) {
    auto session = new hearsay::Session(hearsay::Options(hearsay::Json::parse(fields)), assets, started, releaseFiles);
    session->launch();
    // NSWorkspace refreshes focus on the main run loop. Its default mode
    // also services our dispatch queue until Session::shutdown exits.
    while (true) {
        @autoreleasepool {
            if (![NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:NSDate.distantFuture])
                throw std::runtime_error("HearSay main run loop stopped unexpectedly");
        }
    }
}
