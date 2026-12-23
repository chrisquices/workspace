// @description Source files must not hardcode a specific user’s home directory.

#include "project.hpp"

namespace cli {
void ban_hardcoded_user_home_paths(Project &p) {
    p.scan({R"re(/(?!Users/Shared(?:/|$|[^a-zA-Z0-9_.-]))(Users|home)/[a-zA-Z0-9_.-]+)re"},
           "Use a project-relative path or resolve the current user's home directory.", false);
}
}
