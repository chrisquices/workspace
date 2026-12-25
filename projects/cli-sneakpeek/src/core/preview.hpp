#pragma once

#include "commands.hpp"
#include "output.hpp"

namespace sneakpeek {

struct Preview {
    arg_input<Text> input;
    arg_output<Text> output;
    arg_overwrite_output<bool> overwrite;
    arg_operation<Text> operation;
    Descriptor file{-1};
    struct stat source{};

    std::optional<Response> open_input() {
        const fs::path path(input.value);
        std::signal(SIGINT, [](int) { interrupted = 1; });
        std::signal(SIGTERM, [](int) { interrupted = 1; });

        file.fd = open(path.c_str(), O_RDONLY | O_CLOEXEC | O_NONBLOCK);
        if (file.fd < 0 || fstat(file.fd, &source) != 0 || !S_ISREG(source.st_mode)) {
            return Response::failure(ErrorId::UnreadableInput, "Cannot open a regular file at the input path.");
        }
        if (source.st_size == 0) return Response::failure(ErrorId::UnsupportedInput, "The input file is empty.");
        return std::nullopt;
    }

    std::optional<Response> prepare() {
        if (auto error = open_input()) return error;
        return check_destination(AT_FDCWD, fs::path(output.value), source, overwrite.value);
    }
};

}
