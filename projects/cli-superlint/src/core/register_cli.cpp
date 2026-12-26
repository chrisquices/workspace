#include "project-rules.hpp"
#include "project-cli-rules.hpp"
#include "project-site-rules.hpp"
#include "project-site-christopherqc-rules.hpp"

namespace cli {
const vector<Rule> &rules(const string &group) {
    if (group == "project") return projectRules;
    if (group == "project-cli") return cliRules;
    if (group == "project-site") return siteRules;
    if (group == "project-site-christopherqc") return portfolioRules;
    throw logic_error("Unknown native rule group: " + group);
}
}
