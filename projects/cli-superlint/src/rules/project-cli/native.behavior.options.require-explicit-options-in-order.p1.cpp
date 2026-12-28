// @description Reject missing, repeated, out-of-order and inactive flags before running a command.
// @requires-contract

#include "project.hpp"

namespace cli {
void require_explicit_options_in_order(Project &p) {
    const auto &doc = p.doc().data;
    map<string, string> probes;
    visitOptions(doc, [&](const Json &field, const string &) {
        auto name = "--" + field.at("name").get<string>();
        Json value = "probe";
        if (field.contains("allowed-values")) value = field.at("allowed-values").front();
        else if (field.at("type") == "boolean") value = true;
        else if (field.at("type") == "number" || field.at("type") == "integer") value = 1;
        else if (field.at("type") == "hex-color") value = "#123456";
        probes.emplace(name, value.is_string() ? value.get<string>() : value.dump());
    });

    set<Strings> checked;
    auto reject = [&](const Strings &args, const string &problem) {
        if (!checked.insert(args).second) return;
        checkCancellation();
        auto output = p.launch(args, true);
        if (output.status != 2 || !errorResponse(output.out, "invalid-options"))
            throw Invalid("Expected exit 2 and invalid-options for " + problem + ".");
    };
    auto check = [&](const Strings &args) {
        validateExample(doc, args);
        const size_t start = args.front() == "--mcp" ? 1 : 0;
        if (start) {
            reject(Strings(args.begin() + 1, args.end()), "missing --mcp");
            auto repeated = args;
            repeated.push_back("--mcp");
            reject(repeated, "repeated --mcp");
        }
        Names present;
        for (size_t i = start; i < args.size(); i += 2) {
            present.insert(args[i]);
            // A shorter invocation can omit a whole suffix, even if no single omission is accepted.
            reject(Strings(args.begin(), args.begin() + i), "missing flags starting with " + args[i]);
            auto missing = args;
            missing.erase(missing.begin() + i, missing.begin() + i + 2);
            reject(missing, "missing " + args[i]);
            auto repeated = args;
            repeated.insert(repeated.end(), {args[i], args[i+1]});
            reject(repeated, "repeated " + args[i]);
            if (i > start) {
                auto swapped = args;
                swap(swapped[i-2], swapped[i]);
                swap(swapped[i-1], swapped[i+1]);
                reject(swapped, args[i] + " before " + args[i-2]);
            }
        }
        for (const auto &[flag, value] : probes) {
            if (present.contains(flag)) continue;
            auto inactive = args;
            inactive.insert(inactive.end(), {flag, value});
            reject(inactive, "inactive " + flag);
        }
    };
    for (const auto &sample : doc.at("examples"))
        if (sample.at("command") == "run") check(exampleArguments(doc, sample));
    for (const auto &[name, command] : doc.at("commands").items()) {
        if (name != "mcp" && !command.contains("options")) continue;
        auto args = splitCommand(command.at("command").get<string>());
        args.erase(args.begin());
        check(args);
        if (name != "mcp" && doc.at("commands").contains("mcp")) {
            args.insert(args.begin(), "--mcp");
            reject(args, "combined --mcp and --" + name);
        }
    }
}
}
