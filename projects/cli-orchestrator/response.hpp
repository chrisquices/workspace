#pragma once

#include "nlohmann/json.hpp"

#include <atomic>
#include <cmath>
#include <cstdio>
#include <stdexcept>
#include <string>
#include <string_view>
#include <utility>

namespace cli_contract {

enum class ErrorId;
struct Commands;

class [[nodiscard]] Response final {
public:
    static Response success(nlohmann::json::object_t result) {
        return Response(std::move(result), nullptr, success_code());
    }

    static Response empty() {
        return Response(nullptr, nullptr, success_code());
    }

    static Response failure(ErrorId id, std::string_view message) {
        if (message.find_first_not_of(" \r\n\t") == std::string_view::npos) {
            throw std::invalid_argument("An error message is required.");
        }
        const auto error = lookup(id);
        return Response(nullptr, {{"id", error.name}, {"message", message}}, error.code);
    }

private:
    friend struct Commands;
    struct Error { const char* name; int code; };

    // Defined by build-contract.py from the shared registry.
    static Error lookup(ErrorId);
    static int success_code();

    const std::string line_;
    const int code_;

    static void validate(const nlohmann::json& value) {
        if (value.is_discarded() || value.is_binary()
                || (value.is_number_float() && !std::isfinite(value.get<double>()))) {
            throw std::invalid_argument("The result contains a non-JSON value.");
        }
        if (value.is_structured()) {
            for (const auto& item : value) validate(item);
        }
    }

    static std::string serialize(const nlohmann::json& result, const nlohmann::json& error) {
        validate(result);
        return nlohmann::ordered_json{{"result", result}, {"error", error}}.dump() + '\n';
    }

    Response(const nlohmann::json& result, const nlohmann::json& error, int code)
        : line_(serialize(result, error)), code_(code) {}

    static int write(std::string_view bytes, int code, int write_error) {
        if (std::fwrite(bytes.data(), 1, bytes.size(), stdout) != bytes.size() || std::fflush(stdout)) {
            return write_error;
        }
        return code;
    }
};

}
