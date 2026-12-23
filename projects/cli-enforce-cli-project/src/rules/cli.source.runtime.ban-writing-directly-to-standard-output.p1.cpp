// @description Runtime code must send output through the CLI response writer and diagnostics to standard error.

#include "project.hpp"

namespace cli {
void ban_writing_directly_to_standard_output(Project &p) {
    p.source(
        [&](auto &f, auto &s) {
            const Names native = {".cpp", ".mm",  ".hpp", ".c",  ".h",  ".cc",
                                  ".cxx", ".hxx", ".m",   ".hh", ".inc"};
            const Names js = {".js", ".jsx", ".ts", ".tsx", ".cjs", ".mjs", ".cts", ".mts"};
            auto ext = Path(f.path).extension().string();
            string pattern;
            if (native.contains(ext))
                pattern =
                    R"re(\b(?:w?cout|stdout|fileHandleWithStandardOutput|standardOutput(?!\s*=(?!=)))\b|\b(?:v?w?printf|puts|putchar|putwchar|putchar_unlocked)\s*\(|\b(?:writev?|v?dprintf)\s*\(\s*(?:1|STDOUT_FILENO)\s*,|\b(?:std|fmt)\s*::\s*print(?:ln)?\s*\(\s*(?!\s*stderr\b))re";
            else if (js.contains(ext))
                pattern =
                    R"re(\b(?:console\s*\.\s*(?:log|info|debug|dir|table)|process\s*\.\s*stdout\s*\.\s*write)\s*\()re";
            else if (ext == ".php")
                pattern = R"re((?i)\b(?:echo\b|print\b|printf\s*\(|f(?:write|printf)\s*\(\s*STDOUT\b))re";
            else if (ext == ".py")
                pattern =
                    R"re((?m)^[ \t]*(?:(?:builtins\.)?print\s*\((?!.*file\s*=\s*(?!sys\.stdout))|sys\.(?:stdout|__stdout__)\.(?:buffer\.)?write|os\.writev?\(1,))re";
            else
                return;
            string code = s;
            for (
                auto &m : matches(
                    s,
                    R"re((?s)//[^\n]*|/\*.*?\*/|R"([^\s()\\]{0,16})\(.*?\)\1"|"(?:[^"\\]|\\.)*"|\'(?:[^\'\\\n]|\\.)*\')re"))
                code.replace(m.offset, m.groups[0].size(), m.groups[0].size(), ' ');
            set<int> found;
            for (auto &m : matches(code, pattern))
                found.insert(1 + count(s.begin(), s.begin() + m.offset, '\n'));
            for (int line : found)
                p.fail(p.rule->description, f.path, line, "Return a Response. Send diagnostics to stderr.");
        },
        true);
}
}
