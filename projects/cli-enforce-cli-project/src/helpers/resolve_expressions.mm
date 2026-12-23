#import <JavaScriptCore/JavaScriptCore.h>
#include "project.hpp"
#include "resources.hpp"
namespace cli {
bool hasExpressions(const Json &value) {
    if (value.contains("!jsonata"))
        return true;
    return value.is_structured() && any_of(value.begin(), value.end(), hasExpressions);
}
Json resolve(const Json &doc, const Json &values) {
    if (!hasExpressions(doc))
        return doc;
    @autoreleasepool {
        JSContext *context = [[JSContext alloc] init];
        [context evaluateScript:[NSString stringWithUTF8String:resources::expressions]];
        if (context.exception)
            throw runtime_error(context.exception.toString.UTF8String);
        auto payload = Json{{"document", doc}, {"values", values}}.dump();
        context[@"payload"] = [NSString stringWithUTF8String:payload.c_str()];
        [context evaluateScript:@"resolveContract(JSON.parse(payload)).then(x=>globalThis.answer=JSON."
                                @"stringify(x), e=>globalThis.failure=String(e))"];
        if (context.exception)
            throw Invalid(context.exception.toString.UTF8String);
        if (!context[@"failure"].isUndefined)
            throw Invalid(context[@"failure"].toString.UTF8String);
        if (context[@"answer"].isUndefined)
            throw Invalid("Unresolved JSONata evaluation.");
        return Json::parse(context[@"answer"].toString.UTF8String);
    }
}
}
