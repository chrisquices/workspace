// @description In contract.yaml, omit the required property on options because all options are mandatory.

#include "project.hpp"

namespace cli {
void ban_required_property_on_options(Project &p) { p.optionKeys({"required"}); }
}
