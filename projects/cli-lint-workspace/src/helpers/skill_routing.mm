#import <Foundation/Foundation.h>
#include "skill_routing.hpp"

namespace workspace {
namespace {
NSRegularExpression *pattern(const char *source) {
    NSError *error = nil;
    auto regex = [NSRegularExpression regularExpressionWithPattern:@(source) options:0 error:&error];
    if (!regex)
        throw std::runtime_error(error.localizedDescription.UTF8String);
    return regex;
}
NSRange full(NSString *s) { return NSMakeRange(0, s.length); }
std::string bytes(NSString *s) {
    return std::string(s.UTF8String, [s lengthOfBytesUsingEncoding:NSUTF8StringEncoding]);
}
NSString *capture(NSString *s, NSTextCheckingResult *match, int first, int last) {
    for (int n = first; n <= last; ++n) {
        auto range = [match rangeAtIndex:n];
        if (range.location != NSNotFound)
            return [s substringWithRange:range];
    }
    return [s substringWithRange:match.range];
}

Route route(NSString *s, size_t number, bool docs, bool prose = false) {
    static auto bullet = pattern(R"(^[-*+](?:[ \t]+(.*)|$))");
    static auto code = pattern(R"((\x60+).*?\1)");
    static auto link =
        pattern(R"md((?<![!\\])\[([^\]\n]+)\]\([ \t]*(?:<([^>]+)>|([^\s()]+))(?:[ \t]+"[^"]*")?[ \t]*\))md");
    static auto definition = pattern(R"(^ {0,3}\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+)))");
    static auto extra = pattern(
        R"md((?i)!\[[^\]]*\]\(\s*<?([^\s)>]+)|(?:href|src)\s*=\s*["']([^"']+)["']|(?:[a-z][a-z0-9+.-]*://|(?<![\w/])(?:\.\./|//))[^\s<>"'\x60]+)md");
    Route item{};
    item.number = number;
    auto match = [bullet firstMatchInString:s options:0 range:full(s)];
    if (match && !prose) {
        auto range = [match rangeAtIndex:1];
        s = range.location == NSNotFound
                ? @""
                : [[s substringWithRange:range]
                      stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
        item.bullet = bytes(s);
        item.none = [s caseInsensitiveCompare:@"none"] == NSOrderedSame;
    }
    if (docs && (!item.bullet || item.bullet->empty() || item.none))
        return item;
    auto spans = [code matchesInString:s options:0 range:full(s)];
    NSUInteger span = 0;
    for (NSTextCheckingResult *m in [link matchesInString:s options:0 range:full(s)]) {
        while (span < spans.count && NSMaxRange(spans[span].range) <= m.range.location)
            ++span;
        if (span < spans.count && NSLocationInRange(m.range.location, spans[span].range))
            continue;
        if (trimWhitespace(bytes(capture(s, m, 1, 1))).empty())
            continue;
        item.links.push_back(bytes(capture(s, m, 2, 3)));
    }
    item.targets = item.links;
    auto remaining = [link stringByReplacingMatchesInString:s options:0 range:full(s) withTemplate:@""];
    auto def = [definition firstMatchInString:remaining options:0 range:full(remaining)];
    if (def) {
        item.targets.push_back(bytes(capture(remaining, def, 1, 2)));
        remaining = [remaining substringFromIndex:NSMaxRange(def.range)];
    }
    for (NSTextCheckingResult *m in [extra matchesInString:remaining options:0 range:full(remaining)])
        item.targets.push_back(bytes(capture(remaining, m, 1, 2)));
    if (docs && item.targets.empty())
        item.targets.push_back(bytes(
            [s stringByTrimmingCharactersInSet:[NSCharacterSet characterSetWithCharactersInString:@"\x60"]]));
    return item;
}
}

Routing parseRouting(const std::vector<std::string> &lines) {
    static auto heading = pattern(R"(^ {0,3}#{1,6}(?:[ \t]|$))");
    static auto other = pattern(
        R"((?i)^\s*(?:>[ \t]*|(?:[-*+]|[0-9]{1,9}[.)])[ \t]+)*(?: {0,3}#{1,6}(?:[ \t]|$)|<h[1-6](?:[ \t>]|$)))");
    Routing result;
    Section *current = nullptr;
    for (size_t i = 0; i < lines.size(); ++i) {
        @autoreleasepool {
            auto &line = lines[i];
            auto text = [[NSString alloc] initWithBytes:line.data()
                                                 length:line.size()
                                               encoding:NSUTF8StringEncoding];
            if ([heading firstMatchInString:text options:0 range:full(text)])
                current = nullptr;
            if (line == docsHeading || line == instructionsHeading) {
                auto &section = line == docsHeading ? result.docs : result.instructions;
                if (section.heading)
                    result.repeated.push_back(i + 1);
                else {
                    section.heading = i + 1;
                    current = &section;
                }
                continue;
            }
            if ([other firstMatchInString:text options:0 range:full(text)])
                result.unexpected.push_back(i + 1);
            if (current && !trimWhitespace(line).empty())
                current->items.push_back(route(text, i + 1, current == &result.docs));
        }
    }
    return result;
}
}

namespace workspace {
std::string decodeEntities(const std::string &target) {
    @autoreleasepool {
        if (target.find('\0') != std::string::npos)
            return {};
        static auto entity = pattern(R"(&(?:#(?:[xX][a-fA-F0-9]+|[0-9]+);?|[a-zA-Z]+;))");
        static NSDictionary *symbols = @{
            @"sol" : @"/",
            @"bsol" : @"\\",
            @"period" : @".",
            @"colon" : @":",
            @"quest" : @"?",
            @"num" : @"#",
            @"amp" : @"&",
            @"AMP" : @"&",
            @"lt" : @"<",
            @"gt" : @">",
            @"quot" : @"\"",
            @"apos" : @"'",
            @"percnt" : @"%",
            @"lowbar" : @"_",
            @"plus" : @"+",
            @"equals" : @"="
        };
        NSMutableString *text = [@(target.c_str()) mutableCopy];
        auto matches = [entity matchesInString:text options:0 range:full(text)];
        for (NSTextCheckingResult *match in matches.reverseObjectEnumerator) {
            NSString *key = [[text substringWithRange:match.range] substringFromIndex:1];
            if ([key hasSuffix:@";"])
                key = [key substringToIndex:key.length - 1];
            NSString *replacement = symbols[key];
            if ([key hasPrefix:@"#"]) {
                bool hex = [key.lowercaseString hasPrefix:@"#x"];
                auto code = strtoul(key.UTF8String + (hex ? 2 : 1), nullptr, hex ? 16 : 10);
                if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff))
                    return {};
                uint32_t scalar = code;
                replacement = [[NSString alloc] initWithBytes:&scalar
                                                       length:sizeof scalar
                                                     encoding:NSUTF32LittleEndianStringEncoding];
            }
            if (replacement)
                [text replaceCharactersInRange:match.range withString:replacement];
        }
        return bytes(text);
    }
}

std::optional<Path> localPath(const std::string &target) {
    @autoreleasepool {
        NSMutableString *text = [@(decodeEntities(target).c_str()) mutableCopy];
        auto suffix =
            [text rangeOfCharacterFromSet:[NSCharacterSet characterSetWithCharactersInString:@"?#"]];
        if (suffix.location != NSNotFound)
            [text deleteCharactersInRange:NSMakeRange(suffix.location, text.length - suffix.location)];
        auto decoded = [text stringByRemovingPercentEncoding];
        if (!decoded)
            return {};
        auto value = bytes(decoded);
        if (value.starts_with('/') || value.find('\\') != std::string::npos ||
            value.find('\0') != std::string::npos)
            return {};
        static auto scheme = pattern(R"(^[a-zA-Z][a-zA-Z0-9+.-]*:)");
        if (value.empty() || [scheme firstMatchInString:decoded options:0 range:full(decoded)])
            return {};
        Path relative;
        for (const auto &part : Path(value))
            if (!part.empty() && part != ".")
                relative /= part;
        return relative;
    }
}

std::optional<Path> referencePath(const std::string &target) {
    auto path = localPath(target);
    if (!path || path->parent_path().empty() || *path->begin() != "references")
        return {};
    for (const auto &part : *path)
        if (part == "..")
            return {};
    return path;
}

std::optional<Path> resolveLocal(const Path &relativeSource, const Path &target) {
    auto result = relativeSource.parent_path();
    for (const auto &part : target) {
        if (part == "..") {
            if (result.empty())
                return {};
            result = result.parent_path();
        } else
            result /= part;
    }
    return result;
}

std::vector<DocumentLink> documentLinks(const std::vector<std::string> &lines, bool reference) {
    std::vector<DocumentLink> result;
    std::string fence;
    for (size_t i = 0; i < lines.size(); ++i) {
        const auto &line = lines[i];
        auto start = line.find_first_not_of(' ');
        if (start <= 3 && (line[start] == '~' || line[start] == 96)) {
            auto end = line.find_first_not_of(line[start], start);
            auto marker = line.substr(start, end - start);
            if (fence.empty() && marker.size() >= 3) {
                fence = marker;
                continue;
            }
            if (!fence.empty() && marker.starts_with(fence) &&
                (end == std::string::npos || trimWhitespace(line.substr(end)).empty())) {
                fence.clear();
                continue;
            }
        }
        if (!fence.empty())
            continue;
        @autoreleasepool {
            auto text = [[NSString alloc] initWithBytes:line.data()
                                                 length:line.size()
                                               encoding:NSUTF8StringEncoding];
            auto item = route(text, i + 1, false, true);
            for (const auto &target : reference ? item.targets : item.links)
                result.push_back({i + 1, target, localPath(target)});
        }
    }
    return result;
}
}
