#pragma once

#include "static-preview.hpp"

namespace sneakpeek::document {

struct Failure {
    ErrorId id;
    std::string message;
};

inline void check_cancelled() {
    if (interrupted) throw Failure{ErrorId::Cancelled, "Preview cancelled."};
}

struct Workspace {
    fs::path root;

    Workspace();
    Workspace(const Workspace&) = delete;
    Workspace& operator=(const Workspace&) = delete;
    ~Workspace();

    void unpack(const char* section) const;
};

struct Input {
    Text bytes;
    Text office_extension() const;
    std::string html() const;
};

void print_office(const Workspace& work, Text bytes, Text extension);
void print_html(const Workspace& work, std::string html, Integer page);

}
