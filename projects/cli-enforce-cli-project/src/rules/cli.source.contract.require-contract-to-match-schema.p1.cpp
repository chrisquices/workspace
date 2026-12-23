// @description The project’s contract.yaml must match the CLI contract schema.

#include "project.hpp"

namespace cli {
void require_contract_to_match_schema(Project &p) { validateSchema(p.doc()); }
}
