#import <Foundation/Foundation.h>
#include "skill_routing.hpp"
#include <algorithm>
#include <regex>

namespace workspace {
namespace {
void addLink(SkillDocument &doc, size_t number, const std::string &raw) {
    doc.navigation.insert(number);
    auto value = decodeEntities(raw);
    auto hash = value.find('#');
    if (hash == std::string::npos || hash + 1 == value.size())
        return;
    auto path = localPath(raw);
    if (!path && hash && value.front() != '?')
        return;
    auto fragment = value.substr(hash + 1);
    auto decoded = [@(fragment.c_str()) stringByRemovingPercentEncoding];
    doc.anchorLinks.push_back({number, decoded ? decoded.UTF8String : fragment, path});
}

void heading(SkillDocument &doc, std::set<std::string> &slugs, std::string text) {
    static const std::regex images(R"(!\[[^\]]*\]\([^)]*\)|<[^>]*>)");
    static const std::regex labels(R"(\[([^\]]+)\]\([^)]*\))");
    static const std::regex emphasis(R"((^|\s)_{1,2}([^_]+)_{1,2}(?=\s|$))");
    text = std::regex_replace(text, images, "");
    text = std::regex_replace(text, labels, "$1");
    text = std::regex_replace(text, emphasis, "$1$2");
    auto title = lowercase(trimWhitespace(decodeEntities(text)));
    NSString *source = @(title.c_str());
    auto idText = [source stringByReplacingOccurrencesOfString:@"[^\\p{L}\\p{M}\\p{N}_ -]"
                                                   withString:@""
                                                      options:NSRegularExpressionSearch
                                                        range:NSMakeRange(0, source.length)];
    std::string base = [idText stringByReplacingOccurrencesOfString:@" " withString:@"-"].UTF8String;
    auto slug = base;
    for (size_t n = 1; !slugs.insert(slug).second; ++n)
        slug = base + "-" + std::to_string(n);
    doc.anchors.insert(slug);
}

void html(SkillDocument &doc, size_t number, const std::string &line) {
    static const std::regex tags(R"(<([a-zA-Z][\w:-]*)\s+([^>]*)>)");
    static const std::regex attrs(R"attr((?:^|\s)([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))attr");
    for (std::sregex_iterator tag(line.begin(), line.end(), tags), end; tag != end; ++tag) {
        auto attributes = tag->str(2);
        for (std::sregex_iterator it(attributes.begin(), attributes.end(), attrs); it != end; ++it) {
            auto name = lowercase(it->str(1));
            auto value = it->str(2) + it->str(3) + it->str(4);
            if (name == "id" || (name == "name" && lowercase(tag->str(1)) == "a"))
                doc.anchors.insert(decodeEntities(value));
            if (name == "href")
                addLink(doc, number, value);
            if (name == "src" || name == "srcset" || name == "xlink:href")
                doc.navigation.insert(number);
        }
    }
}
}

void indexMarkdown(SkillDocument &doc, bool router) {
    static const std::regex fenceMarker(R"(^ {0,3}(`{3,}|~{3,})(.*)$)");
    static const std::regex code(R"((`+).*?\1)");
    static const std::regex title(R"(^ {0,3}#{1,6}(?:[ \t]+(.*)|$))");
    static const std::regex suffix(R"([ \t]+#+[ \t]*$)");
    static const std::regex underline(R"(^ {0,3}(?:=+|-+)[ \t]*$)");
    static const std::regex definition(R"(^ {0,3}\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+)))");
    static const std::regex link(R"((!?)\[([^\]]*)\](?:\(\s*(?:<([^>]*)>|([^\s)]*))(?:\s+[^)]*)?\)|\[([^\]]*)\])?)");
    static const std::regex url(R"((?:https?://|www\.)\S+|<[a-zA-Z][\w+.-]*:[^ >]+>|\b[\w.+-]+@[\w.-]+\.\w+)", std::regex::icase);
    std::map<std::string, std::string> definitions;
    std::vector<std::pair<size_t, std::string>> references;
    std::set<std::string> slugs;
    std::string fence, previous;
    size_t start = 0;
    if (router && doc.matches(1, "---")) {
        auto end = std::find(doc.lines.begin() + 1, doc.lines.end(), "---");
        if (end != doc.lines.end())
            start = end - doc.lines.begin() + 1;
    }
    for (size_t i = start; i < doc.lines.size(); ++i) {
        @autoreleasepool {
            auto &raw = doc.lines[i];
            std::smatch match;
            if (std::regex_match(raw, match, fenceMarker)) {
                if (fence.empty())
                    fence = match.str(1);
                else if (match.str(1).starts_with(fence) && trimWhitespace(match.str(2)).empty())
                    fence.clear();
                previous.clear();
                continue;
            }
            if (!fence.empty() || raw.starts_with("    ") || raw.starts_with('\t'))
                continue;
            if (std::regex_match(raw, match, title)) {
                heading(doc, slugs, std::regex_replace(match.str(1), suffix, ""));
                previous.clear();
            } else if (!previous.empty() && std::regex_match(raw, underline)) {
                heading(doc, slugs, previous);
                previous.clear();
            } else
                previous = trimWhitespace(raw);

            auto line = std::regex_replace(raw, code, "code");
            if (std::regex_search(line, match, definition)) {
                definitions.emplace(lowercase(match.str(1)), match.str(2) + match.str(3));
                doc.navigation.insert(i + 1);
                continue;
            }
            html(doc, i + 1, line);
            if (std::regex_search(line, url))
                doc.navigation.insert(i + 1);
            for (std::sregex_iterator it(line.begin(), line.end(), link), end; it != end; ++it) {
                if (it->position() && line[it->position() - 1] == '\\')
                    continue;
                if ((*it)[3].matched || (*it)[4].matched) {
                    doc.navigation.insert(i + 1);
                    if (it->str(1).empty())
                        addLink(doc, i + 1, it->str(3) + it->str(4));
                } else if (it->str(1).empty())
                    references.emplace_back(i + 1, lowercase(it->str(5).empty() ? it->str(2) : it->str(5)));
            }
        }
    }
    for (const auto &[number, label] : references)
        if (auto found = definitions.find(label); found != definitions.end())
            addLink(doc, number, found->second);
}
}
