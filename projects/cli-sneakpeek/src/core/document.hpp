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

const fs::path& runtime_root(const char* section);

struct Input {
    Text bytes;
    Text office_extension() const;
    std::string html() const;
};

struct Pages {
    Integer first;
    Integer count;
    std::optional<double> duration;

    Integer last() const { return first + count - 1; }
};

Response render(StaticPreview& preview, const Pages& pages);
void print_office(const Workspace& work, Text bytes, Text extension);
void print_html(const Workspace& work, std::string html, Integer lastPage);

}
