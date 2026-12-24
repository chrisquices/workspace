// @description In contract.yaml, omit the optional property on options because all options are mandatory.

#include "project.hpp"

namespace cli {
void ban_optional_property_on_options(Project &p) { p.optionKeys({"optional"}); }
}
