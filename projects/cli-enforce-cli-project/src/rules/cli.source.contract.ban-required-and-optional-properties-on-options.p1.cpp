// @description Options in contract.yaml must not declare required or optional because every option is mandatory.

#include "project.hpp"

namespace cli {
void ban_required_and_optional_properties_on_options(Project &p) { p.optionKeys({"required", "optional"}); }
}
