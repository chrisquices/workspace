#include "skill_directories.hpp"
#include <fstream>
#include <nlohmann/json.hpp>

namespace workspace {
Manifest readManifest(const Path &path) {
    using Json = nlohmann::json;
    using Event = Json::parse_event_t;
    std::ifstream input(path);
    Manifest manifest;
    std::vector<std::set<std::string>> objects;
    try {
        auto data = Json::parse(input, [&](int, Event event, Json &value) {
            if (event == Event::object_start)
                objects.emplace_back();
            else if (event == Event::object_end)
                objects.pop_back();
            else if (event == Event::key) {
                auto &key = value.get_ref<const std::string &>();
                if (!objects.back().insert(key).second)
                    manifest.duplicates.insert(key);
            }
            return true;
        });
        manifest.object = data.is_object();
    } catch (const Json::exception &error) {
        manifest.duplicates.clear();
        manifest.error = error.what();
    }
    return manifest;
}
}
