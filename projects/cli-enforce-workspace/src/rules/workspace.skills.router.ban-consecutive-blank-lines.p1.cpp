// @description SKILL.md must not contain two or more consecutive blank lines.
// @autofix

#include "skill_routing.hpp"

namespace workspace {
void ban_consecutive_blank_lines(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        bool previous = false;
        for (size_t i = 0; i < document->lines.size(); ++i) {
            bool blank = trimWhitespace(document->lines[i]).empty();
            if (blank && previous)
                finding(report, path, i + 1, "Remove the extra blank line.");
            previous = blank;
        }
    }
}
bool fix_ban_consecutive_blank_lines(const Path &path) { return repairSpacing(path, Spacing::Consecutive); }
}
