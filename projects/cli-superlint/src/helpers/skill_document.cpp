#include "skill_routing.hpp"
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>
#include <cerrno>
#include <strings.h>
#include <regex>
#include <algorithm>

namespace workspace {
namespace {
struct File {
    int fd;
    ~File() {
        if (fd >= 0)
            close(fd);
    }
};

std::optional<std::string> readText(const Path &path, struct stat &info) {
    File source{open(path.c_str(), O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC)};
    if (source.fd < 0 || fstat(source.fd, &info) || !S_ISREG(info.st_mode))
        return {};
    std::string text;
    char buffer[16384];
    for (;;) {
        auto n = read(source.fd, buffer, sizeof buffer);
        if (n < 0 && errno == EINTR)
            continue;
        if (n < 0)
            return {};
        if (n == 0)
            break;
        text.append(buffer, n);
    }
    if (!validUtf8(text))
        return {};
    return text;
}

// Missing fields and present fields without a usable value have separate rules.
std::optional<std::string> field(const SkillDocument &doc, size_t number, const std::string &key) {
    if (number > doc.lines.size())
        return {};
    const auto &line = doc.lines[number - 1];
    if (line == key + ":")
        return "";
    if (!line.starts_with(key + ": "))
        return {};
    auto value = trimWhitespace(line.substr(key.size() + 2));
    if (value.starts_with('"') || value.starts_with('\'')) {
        for (auto end = value.size(); end-- > 1;) {
            if (value[end] != value.front())
                continue;
            auto next = value.find_first_not_of(" \t", end + 1);
            if (end + 1 == value.size() ||
                (next != std::string::npos && next > end + 1 && value[next] == '#')) {
                auto inside = value.substr(1, end - 1);
                return trimWhitespace(inside).empty() ? "" : inside;
            }
        }
        return "";
    }
    auto comment = value.find_first_of("#");
    while (comment != std::string::npos && comment && value[comment - 1] != ' ' && value[comment - 1] != '\t')
        comment = value.find('#', comment + 1);
    if (comment != std::string::npos)
        value = trimWhitespace(value.substr(0, comment));
    if (value.starts_with('|') || value.starts_with('>') || value == "~" || value == "[]" || value == "{}" ||
        (value.size() == 4 && !strcasecmp(value.c_str(), "null")))
        return "";
    return value;
}

const std::regex lineBreak("\r\n|[\n\r\v\f\x1c-\x1e]|\xc2\x85|\xe2\x80[\xa8\xa9]");
}

bool SkillDocument::hasContent() const {
    return std::any_of(lines.begin(), lines.end(), [](const auto &line) {
        return !trimWhitespace(line).empty();
    });
}

bool SkillDocument::hasTitle() const {
    return !lines.empty() && lines.front().starts_with("# ") && !trimWhitespace(lines.front().substr(2)).empty();
}

std::optional<std::string> SkillDocument::interfaceField(size_t number, const std::string &key) const {
    if (!number || number > lines.size())
        return {};
    const auto &line = lines[number - 1];
    return field(*this, number, line.substr(0, line.find_first_not_of(" \t")) + key);
}

std::optional<SkillDocument> readSkillDocument(const Path &path, DocumentKind kind) {
    struct stat info{};
    auto text = readText(path, info);
    if (!text)
        return {};
    SkillDocument doc;
    size_t start = 0;
    for (std::sregex_iterator it(text->begin(), text->end(), lineBreak), end; it != end; ++it) {
        doc.lines.push_back(text->substr(start, it->position() - start));
        start = it->position() + it->length();
    }
    if (start < text->size())
        doc.lines.push_back(text->substr(start));
    if (kind == DocumentKind::Router) {
        doc.name = field(doc, 2, "name");
        doc.description = field(doc, 3, "description");
        doc.routing = std::make_shared<Routing>(parseRouting(doc.lines));
    } else if (kind == DocumentKind::Reference || kind == DocumentKind::Markdown) {
        doc.links = documentLinks(doc.lines, kind == DocumentKind::Reference);
    }
    if (path.extension() == ".md")
        indexMarkdown(doc, kind == DocumentKind::Router);
    return doc;
}

bool fix_require_empty_line_5_after_metadata(const Path &path) { return repairSpacing(path, Spacing::Metadata); }

bool repairSpacing(const Path &path, Spacing change) {
    struct stat before{}, current{};
    auto text = readText(path, before);
    if (!text || before.st_nlink != 1)
        return false;
    struct Line {
        std::string body, ending;
    };
    std::vector<Line> lines;
    size_t start = 0;
    for (std::sregex_iterator it(text->begin(), text->end(), lineBreak), end; it != end; ++it) {
        lines.push_back({text->substr(start, it->position() - start), it->str()});
        start = it->position() + it->length();
    }
    if (start < text->size())
        lines.push_back({text->substr(start), ""});

    std::string updated;
    if (change == Spacing::Consecutive) {
        bool previousBlank = false;
        for (const auto &line : lines) {
            bool blank = trimWhitespace(line.body).empty();
            if (!blank || !previousBlank)
                updated += line.body + line.ending;
            previousBlank = blank;
        }
    } else {
        size_t at = 4;
        if (change == Spacing::ReferenceTitle) {
            if (lines.empty() || !lines.front().body.starts_with("# ") ||
                trimWhitespace(lines.front().body.substr(2)).empty())
                return false;
            at = 1;
        } else if (change == Spacing::Metadata) {
            if (lines.size() < at || lines[0].body != "---" || lines[3].body != "---")
                return false;
        } else {
            const auto &title = change == Spacing::Docs ? docsHeading : instructionsHeading;
            at = 0;
            for (size_t i = 0; i < lines.size(); ++i) {
                if (lines[i].body != title)
                    continue;
                if (at)
                    return false;
                at = i + 1;
            }
            if (!at || (change == Spacing::Docs && at != 6))
                return false;
            if (change == Spacing::BeforeInstructions) {
                --at;
                while (at && trimWhitespace(lines[at - 1].body).empty())
                    --at;
                if (!at)
                    return false;
            }
        }
        auto &previous = lines[at - 1];
        if (previous.ending.empty())
            previous.ending = lines.front().ending.empty() ? "\n" : lines.front().ending;
        const auto ending = previous.ending;
        if (at < lines.size() && trimWhitespace(lines[at].body).empty()) {
            lines[at].body.clear();
            if (lines[at].ending.empty())
                lines[at].ending = ending;
        } else {
            lines.insert(lines.begin() + at, Line{"", ending});
        }
        for (const auto &line : lines)
            updated += line.body + line.ending;
    }
    if (updated == *text)
        return false;
    *text = std::move(updated);

    auto temp = path.string() + ".XXXXXX";
    File output{mkstemp(temp.data())};
    if (output.fd < 0)
        throw std::system_error(errno, std::generic_category(), path.string());
    try {
        for (size_t offset = 0; offset < text->size();) {
            auto n = write(output.fd, text->data() + offset, text->size() - offset);
            if (n < 0 && errno == EINTR)
                continue;
            if (n <= 0)
                throw std::runtime_error("Cannot write " + temp);
            offset += n;
        }
        if (fchmod(output.fd, before.st_mode & 07777) || fsync(output.fd) || lstat(path.c_str(), &current) ||
            before.st_dev != current.st_dev || before.st_ino != current.st_ino || current.st_nlink != 1 ||
            before.st_ctimespec.tv_sec != current.st_ctimespec.tv_sec ||
            before.st_ctimespec.tv_nsec != current.st_ctimespec.tv_nsec)
            throw std::runtime_error("Cannot safely replace " + path.string());
        fs::rename(temp, path);
    } catch (...) {
        unlink(temp.c_str());
        throw;
    }
    return true;
}
}
