#include "apple.hpp"
#include "contract.hpp"
#include <algorithm>
#include <csignal>


namespace gm {
int run(const cli_contract::Input& input, Network& network) {
    if (input.operation() == "query") {
        if (!input.visual() && !input.text() && !input.sound())
            throw cli_contract::detail::OptionError("Enable at least one of --visual, --text or --sound.");
        query(network, input.phrase(), input.visual(), input.text(), input.sound());
        return 0;
    }
    auto levels = std::begin(Options::levels);
    Options options{
        .accuracy = int(std::find(levels, std::end(Options::levels), input.accuracy()) - levels),
        .includeText = input.include_text(),
        .ocr = input.ocr(),
        .visual = input.visual(),
        .speech = input.speech(),
        .sound = input.sound()
    };
    return extract(network, options, input.has_stdin() ? std::nullopt : std::optional(input.input()));
}
}

int main(int argc, char** argv) {
    signal(SIGPIPE, SIG_IGN);
    @autoreleasepool {
        try {
            try {
                gm::Network network;
                return cli_contract::run(argc, argv, [&](const cli_contract::Input& input) {
                    network.warm = cli_contract::worker::active();
                    return gm::run(input, network);
                });
            }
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
