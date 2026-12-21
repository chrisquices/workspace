#include <JavaScriptCore/JavaScript.h>
#include <memory>

namespace cli_contract::detail {

inline Json evaluate(const Json& payload) {
    using Context = std::unique_ptr<OpaqueJSContext, decltype(&JSGlobalContextRelease)>;
    using String = std::unique_ptr<OpaqueJSString, decltype(&JSStringRelease)>;
    const Context context(JSGlobalContextCreate(nullptr), JSGlobalContextRelease);
    if (!context) throw std::runtime_error("Cannot create a JSONata context.");

    const auto script = [&](const char* source) {
        const String code(JSStringCreateWithUTF8CString(source), JSStringRelease);
        auto value = JSEvaluateScript(context.get(), code.get(), nullptr, nullptr, 1, nullptr);
        if (!value) throw std::runtime_error("Cannot evaluate the embedded JSONata engine.");
        return value;
    };
    // Only the bundled resolver is executable. Both expressions and argv are JSON data.
    const String data(JSStringCreateWithUTF8CString(payload.dump().c_str()), JSStringRelease);
    const auto input = JSValueMakeFromJSONString(context.get(), data.get());
    const auto function = JSValueToObject(context.get(), script(engine_source().c_str()), nullptr);
    if (!input || !function || !JSObjectCallAsFunction(context.get(), function, nullptr, 1, &input, nullptr)) {
        throw std::runtime_error("Cannot run the JSONata resolver.");
    }
    const String reply(JSValueToStringCopy(context.get(), script("response"), nullptr), JSStringRelease);
    if (!reply) throw std::runtime_error("Missing JSONata response.");
    std::string buffer(JSStringGetMaximumUTF8CStringSize(reply.get()), '\0');
    const auto length = JSStringGetUTF8CString(reply.get(), buffer.data(), buffer.size());
    if (!length) throw std::runtime_error("Invalid JSONata response.");
    buffer.resize(length - 1);
    auto response = Json::parse(buffer);
    if (response.contains("error")) throw OptionError(text(response.at("error")));
    return std::move(response.at("results"));
}

inline void resolve(Json& document, const Json& values, const char* bindings) {
    auto request = Json::parse(bindings);
    auto inputs = Json::array();
    for (const auto& [name, path] : request.at("paths").items()) {
        inputs.push_back(Json::array({path, values.at(name)}));
    }
    request.erase("paths");
    request["inputs"] = std::move(inputs);
    request["document"] = document;
    const auto results = evaluate(request);
    for (const auto& tag : request.at("tags")) {
        if (tag.at("active") && std::none_of(results.begin(), results.end(), [&](const Json& result) {
                return result.at(0) == tag.at("path");
            })) {
            throw OptionError("An expression requires a value outside the selected options.");
        }
    }
    for (const auto& result : results) {
        auto* target = &document;
        for (const auto& key : result.at(0)) {
            target = key.is_number() ? &target->at(key.get<std::size_t>()) : &target->at(text(key));
        }
        *target = result.at(1);
    }
}

}
