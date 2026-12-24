#include "apple.hpp"
#include "contract.hpp"
#include <algorithm>
#include <csignal>


namespace gm {
int run(const cli_contract::Input& input) {
    if (input.has_notices()) {
        Resource r("notices");
        emit({{"type","notices"},{"text",string(reinterpret_cast<const char*>(r.bytes.data()), r.bytes.size())}});
        return 0;
    }
    Options options;
    if (input.subcommand == "query") {
        options.only = input.only();
        query(options, input.operands.front());
        return 0;
    }
    auto levels = std::begin(Options::levels);
    options.accuracy = int(std::find(levels, std::end(Options::levels), input.accuracy()) - levels);
    options.stdinMode = input.has_stdin();
    options.vectorsOnly = input.vectors_only();
    options.ocr = !input.no_ocr();
    options.visual = !input.no_visual();
    options.speech = !input.no_speech();
    options.sound = !input.no_sound();
    return extract(options, input.operands);
}
}

int main(int argc, char** argv) {
    signal(SIGPIPE, SIG_IGN);
    @autoreleasepool {
        try {
            try { return cli_contract::run(argc, argv, gm::run); }
            catch (const gm::OutputError&) { throw; }
            catch (const gm::Invalid& e) {
                gm::emitError({{"id","invalid-input"},{"message",e.what()}});
                return 2;
            }
            catch (const std::exception& e) {
                gm::emitError({{"id","runtime-error"},{"message",e.what()}});
                return 1;
            }
        } catch (const gm::OutputError&) { return 1; }
    }
}
