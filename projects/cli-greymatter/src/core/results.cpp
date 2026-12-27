#include "core.hpp"
#include "contract.hpp"
#include <cerrno>
#include <unistd.h>

namespace gm {
static void writeResponse(Json result, Json error) {
    Json body{{"result", std::move(result)}, {"error", std::move(error)}};
    if (cli_contract::worker::active()) return cli_contract::worker::output(body);
    auto line = body.dump(-1, ' ', false, Json::error_handler_t::replace) + '\n';
    string_view bytes(line);
    const int destination = STDOUT_FILENO;
    while (!bytes.empty()) {
        auto n = write(destination, bytes.data(), bytes.size());
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) throw OutputError("Could not write to stdout");
        bytes.remove_prefix(n);
    }
}

void emit(Json record) {
    writeResponse(std::move(record), nullptr);
}

void emitError(Json error) {
    writeResponse(nullptr, std::move(error));
}

}
