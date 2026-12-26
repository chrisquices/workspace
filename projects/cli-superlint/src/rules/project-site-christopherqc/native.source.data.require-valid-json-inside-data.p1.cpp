// @description Each JSON file under src/data must contain valid JSON.

#include "project.hpp"

namespace cli {
void require_valid_json_inside_data(Project &p) {
    for (const auto &entry : p.files) {
        if (!entry.regular || !entry.path.starts_with("src/data/") || !entry.path.ends_with(".json")) continue;
        checkCancellation();
        const auto data = read(p.root / entry.path);
        try {
            const auto parsed = Json::parse(data);
        } catch (const Json::parse_error &error) {
            const auto offset = min(data.size(), error.byte - 1);
            p.fail("Invalid JSON.", entry.path, 1 + count(data.begin(), data.begin() + offset, '\n'));
        }
    }
}
}
