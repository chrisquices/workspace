#import <AVFoundation/AVFoundation.h>
#include "shared.hpp"
#include <mach/mach.h>
#include <set>
#include <condition_variable>
#include <mutex>
#include <thread>
#include <pthread.h>

namespace hearsay {
using Turn = int64_t;
using std::runtime_error;

Options::Options(const Json& fields, const Options* current) {
    // A running session may reuse values supplied for an active feature.
    // Startup and newly enabled features have no inherited settings.
    Json supplied = fields;
    const Json active = current ? current->describe() : Json::object();
    auto take = [&](const string& key) -> Json {
        auto it = supplied.find(key);
        if (it == supplied.end()) {
            if (active.contains(key)) return active.at(key);
            throw runtime_error("Missing required setting: " + key);
        }
        auto value = std::move(*it);
        supplied.erase(it);
        return value;
    };
    auto flag = [&](const string& key) {
        auto value = take(key);
        if (!value.is_boolean()) throw runtime_error(key + " expects a boolean");
        return value.get<bool>();
    };
    auto positive = [&](const string& key) {
        auto value = take(key);
        if (!value.is_number_integer() || value < 1 || value > INT_MAX)
            throw runtime_error(key + " expects a positive integer up to 2147483647");
        return value.get<int>();
    };
    commands=flag("enable-commands");
    diagnostics=flag("enable-diagnostics");
    silenceMs=positive("commands-silence-ms");
    if (!supplied.empty()) throw runtime_error("Unknown setting: "+supplied.begin().key());
}

Json Options::describe() const {
    return {{"enable-commands",commands},{"enable-diagnostics",diagnostics},
            {"commands-silence-ms",silenceMs}};
}

static void errorEvent(const string& reason, Turn turn = 0) {
    nlohmann::json error{{"id", "session-error"}, {"message", reason.empty() ? "Unknown error" : reason}};
    if (turn) error["turn"] = turn;
    writeResponse(nullptr, std::move(error));
}

// MLX streams belong to the thread that created them. A serial dispatch
// queue orders jobs but may run successive audio frames on different threads.
class InferenceWorker {
    std::mutex mutex;
    std::condition_variable available;
    std::deque<dispatch_block_t> pending;
    std::thread worker{[this] {
        pthread_setname_np("hearsay.inference");
        pthread_set_qos_class_self_np(QOS_CLASS_USER_INITIATED,0);
        for (;;) {
            @autoreleasepool {
                std::unique_lock lock(mutex);
                available.wait(lock,[this]{ return !pending.empty(); });
                dispatch_block_t job=pending.front();
                pending.pop_front();
                lock.unlock();
                if (!job) return;
                job();
            }
        }
    }};

public:
    void submit(dispatch_block_t job) {
        {
            std::lock_guard lock(mutex);
            pending.push_back(job);
        }
        available.notify_one();
    }
    ~InferenceWorker() {
        submit(nil);
        worker.join();
    }
};

class Session {
    Options options;
    Assets assets;
    double started;
    double runtimeLoaded;
    double microphoneOpenMs=0;
    void (*releaseFiles)();
    InferenceWorker inference;
    dispatch_source_t input = nullptr, interruptSignal = nullptr, terminateSignal = nullptr;
    AudioIO audio;
    bool listening=false, requesting=false, quitting=false, skippingLine=false;
    uint64_t microphoneGeneration=0, commandGeneration=0;
    string line;

    // The inference queue owns the models and all per-utterance buffers.
    std::unique_ptr<Semantic> semantic;
    std::unique_ptr<Detector> detector;
    std::unique_ptr<Zipformer> decoder;
    Zipformer::Stream stream;
    Turn turn=0;
    string partial;
    uint64_t onsetGeneration=0;

    Desktop desktop{options,[this](Json data) {
        if (data.contains("error")) return errorEvent(data.at("error").get<string>(),data.value("turn",Turn{}));
        emit(std::move(data));
    }};

    void shutdown(int code) {
        if (quitting) return;
        quitting=true;
        if (input) dispatch_source_cancel(input);
        stop(false);
        inference.submit(^{
            decoder.reset();
            detector.reset();
            semantic.reset();
            dispatch_async(dispatch_get_main_queue(),^{
                emit({{"event","shutdown"}});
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
        if (options.diagnostics && options.commands) {
            data["commands-decoder"]=Zipformer::method;
            data["commands-beam-width"]=Zipformer::paths;
        }
        if (name=="ready" && options.diagnostics) {
            auto ready=now();
            data["startup_ms"]=(ready-started)*1000;
            data["runtime_load_ms"]=(runtimeLoaded-started)*1000;
            data["session_init_ms"]=(ready-runtimeLoaded)*1000;
        }
        emit(std::move(data));
    }

    void cancelActions() {
        ++commandGeneration;
        desktop.cancel();
    }


    void completeMatch(const Match& match,const string& text,Focus focus,bool execute,Turn current,
                       double matchingSeconds,Json transcript) {
        if (!transcript.empty()) {
            transcript["recognized"]=bool(match.action);
            emit(std::move(transcript));
        }
        Json event{{"event",match.action?"command_matched":"command_unrecognized"},{"text",text}};
        if (current) event["turn"]=current;
        if (match.action) {
            event.update(match.action->describe());
            event["method"]=match.exact?"exact":"semantic";
        }
        if (options.diagnostics && !match.diagnostics.is_null()) {
            event["matching_ms"]=matchingSeconds*1000;
            event["normalized"]=match.normalized;
            event["diagnostics"]=match.diagnostics;
            event["application"]=focus.bundle;
        }
        emit(event);
        if (!execute || !match.action) return;
        const Action& action=*match.action;
        if (action.kind==Kind::Stop) ++commandGeneration;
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

    void recognize(string text, bool execute, Turn current=0, Json transcript=Json::object()) {
        const auto focus=frontmost();
        auto ticket=commandGeneration;
        bool diagnostics=options.diagnostics;
        inference.submit(^{
            try {
                double began=diagnostics ? now() : 0;
                auto match=matchCommand(text,focus.bundle,*semantic,appInstalled,diagnostics);
                double seconds=diagnostics ? now()-began : 0;
                dispatch_async(dispatch_get_main_queue(),^{
                    if (!execute || (!quitting && options.commands && ticket==commandGeneration))
                        completeMatch(match,text,focus,execute,current,seconds,transcript);
                });
            } catch (const std::exception& e) {
                string reason=e.what();
                dispatch_async(dispatch_get_main_queue(),^{ errorEvent(reason,current); });
            }
        });
    }

    void configure(const Json& fields) {
        Options next(fields,&options);
        if (next.commands!=options.commands) cancelActions();
        options=next;
        state("configured");
    }

    void command() {
        @autoreleasepool {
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
                if (op=="commands-test-without-execution" || op=="commands-execute") {
                    if (!options.commands) throw runtime_error("Commands are disabled");
                    if (obj.size()!=1 || !obj.contains("text") || !obj["text"].is_string())
                        throw runtime_error(op+" expects only text");
                    auto text=obj["text"].get<string>();
                    if (text.find_first_not_of(" \r\n\t")==string::npos || text.size()>8192 ||
                        text.find(char(0))!=string::npos) throw runtime_error("Invalid command text");
                    return recognize(text,op=="commands-execute");
                }
                if (!obj.empty()) throw runtime_error("Unexpected field: "+obj.begin().key());
                if (op=="mic-input-start") start();
                else if (op=="mic-input-stop") stop(true);
                else if (op=="commands-list") {
                    auto list=commandCatalog();
                    list["event"]="commands_list";
                    emit(std::move(list));
                } else if (op=="commands-cancel") {
                    cancelActions();
                    emit({{"event","commands_cancelled"}});
                } else if (op=="status") state("status");
                else if (op=="quit") shutdown(0);
                else throw runtime_error("Unknown operation: "+op);
            } catch (const std::exception& e) { errorEvent(e.what()); }
        }
    }

    void listen() {
        auto generation=microphoneGeneration;
        auto began=options.diagnostics ? now() : 0;
        inference.submit(^{
            try {
                double vadStart=began ? now() : 0;
                if (!detector) detector=std::make_unique<Detector>(assets.silero);
                double zipStart=began ? now() : 0;
                if (!decoder) decoder=std::make_unique<Zipformer>(assets);
                double loaded=began ? now() : 0;
                // The main queue finishes opening the input before this block
                // can run. A failed or cancelled open invalidates the generation.
                dispatch_async(dispatch_get_main_queue(),^{
                    if (generation!=microphoneGeneration) return;
                    requesting=false;
                    listening=true;
                    Json event{{"event","listening"},{"echo_cancellation",audio.echoCancellation()}};
                    if (began && options.diagnostics) {
                        event["mic_input_start_ms"]=(now()-began)*1000;
                        event["mic_input_open_ms"]=microphoneOpenMs;
                        event["silero_init_ms"]=(zipStart-vadStart)*1000;
                        event["zipformer_init_ms"]=(loaded-zipStart)*1000;
                    }
                    emit(std::move(event));
                });
            } catch (const std::exception& e) {
                string reason=e.what();
                dispatch_async(dispatch_get_main_queue(),^{
                    if (generation==microphoneGeneration) audioFailure(reason);
                });
            }
        });
        try {
            audio.open();
            if (began) microphoneOpenMs=(now()-began)*1000;
        } catch (const std::exception& e) { audioFailure(e.what()); }
    }

    void start() {
        if (listening) return state("listening");
        if (requesting) return;
        auto status=[AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio];
        if (status!=AVAuthorizationStatusAuthorized && status!=AVAuthorizationStatusNotDetermined)
            throw runtime_error("Microphone access denied. Check Privacy & Security in System Settings.");
        requesting=true;
        if (status==AVAuthorizationStatusAuthorized) return listen();
        auto generation=microphoneGeneration;
        emit({{"event","requesting_microphone"}});
        [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL allowed) {
            dispatch_async(dispatch_get_main_queue(),^{
                if (generation!=microphoneGeneration) return;
                if (allowed) listen();
                else audioFailure("Microphone access denied");
            });
        }];
    }

    void stop(bool notify) {
        requesting=listening=false;
        ++microphoneGeneration;
        cancelActions();
        audio.close();
        inference.submit(^{
            stream={};
            partial.clear();
            if (detector) detector->reset();
        });
        if (notify) state("idle");
    }

    void audioFailure(const string& reason) {
        errorEvent(reason);
        stop(true);
    }

    void microphone(Detector::Frame frame) {
        if (!listening) return;
        auto generation=microphoneGeneration;
        auto ticket=commandGeneration;
        bool diagnostics=options.diagnostics;
        int threshold=options.silenceMs;
        inference.submit(^{
            try {
                auto signal=detector->process(frame,threshold);
                if (signal==Detector::Action::started) {
                    ++turn;
                    onsetGeneration=ticket;
                    partial.clear();
                    stream={};
                }
                bool final=signal==Detector::Action::ended;
                if (!detector->recording() && !final) return;
                auto current=turn;
                if (signal!=Detector::Action::none) {
                    dispatch_async(dispatch_get_main_queue(),^{
                        if (generation==microphoneGeneration)
                            emit({{"event",final?"speech_ended":"speech_started"},{"turn",current}});
                    });
                }
                size_t chunk=stream.samples ? Zipformer::stride : Zipformer::firstChunk;
                if (!final && detector->buffered()<chunk) return;
                auto samples=detector->takeAudio();
                double began=diagnostics ? now() : 0;
                auto text=decoder->decode(stream,samples,final,threshold);
                double seconds=diagnostics ? now()-began : 0;
                stream.seconds+=seconds;
                if (!final && (text.empty() || text==partial)) return;
                partial=text;
                double total=stream.seconds*1000;
                size_t duration=stream.samples/16;
                auto original=onsetGeneration;
                dispatch_async(dispatch_get_main_queue(),^{
                    if (generation!=microphoneGeneration) return;
                    Json event{{"event",final?"transcript_final":"transcript_partial"},
                               {"turn",current},{"text",text}};
                    if (diagnostics && options.diagnostics) {
                        event["transcriber"]="zipformer";
                        event["transcription_ms"]=seconds*1000;
                        event["zipformer_ms"]=total;
                        event["audio_ms"]=duration;
                    }
                    if (final && options.commands && original==commandGeneration && !text.empty()) {
                        try { recognize(text,true,current,event); }
                        catch (const std::exception& e) { errorEvent(e.what(),current); }
                    } else emit(std::move(event));
                });
            } catch (const std::exception& e) {
                string reason=e.what();
                dispatch_async(dispatch_get_main_queue(),^{
                    if (generation==microphoneGeneration) audioFailure(reason);
                });
            }
        });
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
        : options(config), assets(data), started(time), runtimeLoaded(config.diagnostics ? now() : 0), releaseFiles(release) {}

    void launch() {
        interruptSignal = onSignal(SIGINT);
        terminateSignal = onSignal(SIGTERM);
        audio.frame = [this](Detector::Frame frame) { microphone(frame); };
        audio.failed = [this](const string& message) { audioFailure(message); };
        inference.submit(^{
            try {
                semantic=std::make_unique<Semantic>(assets);
            } catch (const std::exception& e) {
                string reason=e.what();
                dispatch_async(dispatch_get_main_queue(),^{
                    errorEvent(reason);
                    shutdown(1);
                });
                return;
            }
            dispatch_async(dispatch_get_main_queue(),^{
                if (quitting) return;
                releaseFiles();
                state("ready");
                input=dispatch_source_create(DISPATCH_SOURCE_TYPE_READ,STDIN_FILENO,0,dispatch_get_main_queue());
                dispatch_source_set_event_handler(input,^{ readInput(); });
                dispatch_resume(input);
            });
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
