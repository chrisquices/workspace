#include <algorithm>
#include <cstdint>
#include <regex>
#include <variant>

namespace cli_contract::detail {

using Json = nlohmann::ordered_json;

struct OptionError : std::runtime_error {
    ErrorId id;

    explicit OptionError(const std::string& message, ErrorId code = ErrorId::InvalidOptions)
        : std::runtime_error(message), id(code) {}
};

inline const std::string& text(const Json& value) {
    return value.get_ref<const std::string&>();
}

inline bool contains(const Json& list, const Json& value) {
    return std::find(list.begin(), list.end(), value) != list.end();
}

template<class T>
std::variant<T, std::string_view> value_or_literal(const Json& value) {
    if (value.is_string()) return std::string_view(text(value));
    return value.get<T>();
}

// The shortest decimal for the parsed value must represent the original input.
inline bool exact_decimal(std::string_view token, double value) {
    if (token.find('.') != token.npos) {
        while (token.back() == '0') token.remove_suffix(1);
        if (token.back() == '.') token.remove_suffix(1);
    }
    if (std::trunc(value) == value) return token == std::to_string(static_cast<std::int64_t>(value));

    // Floating-point std::to_chars requires macOS 13.3. Use the bundled JSON
    // writer and expand its scientific notation to the CLI's decimal syntax.
    auto decimal = Json(value).dump();
    const auto exponent = decimal.find('e');
    if (exponent != decimal.npos) {
        const int point = 1 + std::stoi(decimal.substr(exponent + 1));
        decimal.resize(exponent);
        if (decimal.size() > 1) decimal.erase(1, 1);
        if (point <= 0) decimal = "0." + std::string(-point, '0') + decimal;
        else decimal.insert(point, 1, '.');
    }
    return token == decimal;
}

class Arguments {
    const Json rules = Json::parse(grammar_json);
    const std::string& prefix = text(rules.at("prefix"));
    const Json* group = nullptr;

    OptionError order_error(int argc, const char* const* argv, int index, const std::string& expected) const {
        const auto& orders = rules.at("orders");
        const auto* order = &orders.at("");
        // The mismatch can precede the selector. Look only in flag positions.
        const auto selector = prefix + "type";
        for (int i = 1; i + 1 < argc; i += 2) {
            if (argv[i] == selector && orders.contains(argv[i + 1])) {
                order = &orders.at(argv[i + 1]);
                break;
            }
        }
        auto message = text(rules.at("invalid-option-order").at("message"));
        const auto replace = [&](std::string_view key, const std::string& value) {
            message.replace(message.find(key), key.size(), value);
        };
        replace("{position}", std::to_string(values.size() + 1));
        replace("{expected}", expected);
        replace("{order}", text(*order));
        replace("{received}", argv[index][0] == prefix.front() ? argv[index] : "a positional argument");
        return OptionError(message);
    }

    Json decode(const std::string& flag, const std::string& token, const Json& option) const {
        const auto& kind = text(option.at("type"));
        const auto literals = option.find("allowed-literals");
        if (literals != option.end() && contains(*literals, token)) return token;
        const auto& patterns = rules.at("patterns");
        if (kind == "string") return token;
        if (patterns.contains(kind)) {
            if (std::regex_match(token, std::regex(text(patterns.at(kind))))) return token;
        } else if (kind == "boolean") {
            const auto& words = rules.at(kind);
            if (words.contains(token)) return words.at(token);
        } else if (std::regex_match(token, std::regex(text(rules.at(kind))))) {
            const auto parsed = Json::parse(token, nullptr, false);
            if (!parsed.is_number() || parsed > rules.at("max-safe-integer")) {
                throw OptionError(flag + " exceeds the safe numeric range.");
            }
            if (kind == "integer" && parsed.is_number_integer()) return parsed.get<std::int64_t>();
            const auto number = parsed.get<double>();
            if (kind == "number" && std::isfinite(number) && exact_decimal(token, number)) return number;
        }
        std::string alternatives;
        if (literals != option.end()) {
            alternatives = literals->size() == 1 ? " or " + literals->front().dump() : " or one of " + literals->dump();
        }
        throw OptionError(flag + " requires a valid " + kind + " value" + alternatives + ".");
    }

    void check(const Json& option) const {
        const auto& name = text(option.at("name"));
        const auto& value = values.at(name);
        if (option.contains("allowed-literals") && contains(option.at("allowed-literals"), value)) return;
        for (const std::string key : {"minimum", "maximum"}) {
            if (!option.contains(key)) continue;
            const auto& limit = option.at(key);
            if (!limit.is_number()) throw OptionError("Invalid " + key + " for " + prefix + name + ".");
            if (value.is_number() && (key == "minimum" ? value < limit : value > limit)) {
                throw OptionError(prefix + name + " " + key + " is " + limit.dump() + ".");
            }
        }
        if (option.contains("allowed-values")) {
            const auto& allowed = option.at("allowed-values");
            if (!allowed.is_array() || !contains(allowed, value)) {
                throw OptionError(prefix + name + " must be one of " + allowed.dump() + ".");
            }
        }
    }

    void check_output(const Json& formats) const {
        const auto& path = text(values.at("output"));
        const auto dot = path.rfind('.');
        if (formats.is_array() && dot != path.npos && dot != 0 && path[dot - 1] != '/') {
            auto suffix = path.substr(dot + 1);
            for (auto& ch : suffix) {
                if (ch >= 'A' && ch <= 'Z') ch += 'a' - 'A';
            }
            if (contains(formats, suffix)) return;
        }
        throw OptionError(prefix + "output requires a file extension from " + formats.dump() + ".");
    }

public:
    Json document = Json::parse(contract_json);
    Json values = Json::object();

    Arguments(int argc, const char* const* argv) {
        for (int i = 1; i < argc; ++i) {
            const std::string token(argv[i]);
            try {
                (void)Json(token).dump();
            } catch (const Json::type_error&) {
                throw OptionError("Arguments must be valid UTF-8.");
            }
            if (token.empty() || token.front() != prefix.front()) continue;
            if (contains(rules.at("switches"), token)) throw OptionError("Use " + token + " alone.");
            if (i % 2 == 1 && !contains(rules.at("flags"), token)) {
                auto message = text(rules.at("unknown-option").at("message"));
                message.replace(message.find("{option}"), sizeof("{option}") - 1, token);
                throw OptionError(message, ErrorId::UnknownOption);
            }
        }

        int index = 1;
        const std::regex syntax(text(rules.at("value")));
        const auto read = [&](const Json& option) {
            const auto& name = text(option.at("name"));
            const auto flag = prefix + name;
            if (index >= argc) throw OptionError("Missing required option " + flag + ".");
            if (argv[index] != flag) throw order_error(argc, argv, index, flag);
            ++index;
            if (index >= argc || !std::regex_match(argv[index], syntax)) {
                throw OptionError("Missing separate value for " + flag + ".");
            }
            values[name] = decode(flag, argv[index++], option);
        };
        for (const auto& item : document.at("options")) {
            if (item.contains("name")) {
                read(item);
            } else if (item.at("when-type") == values.at("type")) {
                group = &item;
                for (const auto& option : item.at("options")) read(option);
                break;
            }
        }
        if (index != argc) throw OptionError("Unexpected argument " + std::string(argv[index]) + ".");
    }

    void validate() const {
        for (const auto& item : document.at("options")) {
            if (item.contains("name")) check(item);
        }
        if (group) {
            for (const auto& option : group->at("options")) check(option);
            if (group->contains("allowed-output-formats")) check_output(group->at("allowed-output-formats"));
        }
    }
};

}
