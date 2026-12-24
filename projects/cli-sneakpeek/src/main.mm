#include "core/commands.hpp"

int main(int argc, char* argv[]) {
    @autoreleasepool {
        return cli_contract::run(argc, argv, sneakpeek::SneakPeek{});
    }
}
