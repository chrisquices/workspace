// @description An unknown option error must name the exact option the CLI rejected.

#include "project.hpp"

namespace cli {
void require_unknown_option_name_in_error_message(Project &p) {
    for (string arg : Strings{unknown, "--another-invalid-cli-project-option"}) {
        auto error = response(p.call(arg).out)["error"];
        if (!error.is_object() || !error["message"].is_string() ||
            !contains(error["message"], "(?<![\\w-])" + arg + "(?![\\w-])"))
            p.fail("The error message must name " + arg + ".");
    }
}
}
