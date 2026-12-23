// @description Options in contract.yaml must not declare default or default-value.

#include "project.hpp"

namespace cli {
void ban_default_values_for_options(Project &p) { p.optionKeys({"default", "default-value"}); }
}
