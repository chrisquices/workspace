// @description Every JSON line in a checked session must contain a result or a structured runtime error.
// @requires-contract

#include "project.hpp"
#include <sstream>

namespace cli {
void require_normalized_session_responses(Project &p) {
    const auto &doc = p.doc().data;
    if (!doc.contains("examples"))
        return;
    for (const auto &sample : doc.at("examples")) {
        if (!sample.value("check-session", false))
            continue;
        if (sample.at("command") != "run" && sample.at("command") != "worker")
            throw Invalid("Only a run or worker example can check a session.");
        auto output = p.launch(exampleArguments(doc, sample), false, true);
        istringstream lines(output.out);
        bool success = false, failure = false;
        for (string line; getline(lines, line);) {
            auto body = response(line);
            if (body.size() == 2 && body.contains("result") && !body.at("result").is_null() &&
                body.contains("error") && body.at("error").is_null()) {
                success = true;
                continue;
            }
            if (body.contains("error") && body.at("error").is_object()) {
                const auto &error = body.at("error");
                if (error.contains("id") && error.at("id").is_string() &&
                    !trim(error.at("id").get<string>()).empty() && errorResponse(line, error.at("id").get<string>())) {
                    failure = true;
                    continue;
                }
            }
            p.fail("Each session line must contain result and error with exactly one null. Errors require id and message.");
            return;
        }
        if (output.status || !success || !failure)
            p.fail("A checked session must emit a result, reject {} with a structured error and exit cleanly on EOF.");
    }
}
}
