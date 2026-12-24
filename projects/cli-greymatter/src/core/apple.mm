#include "apple.hpp"
namespace gm {
NSString* ns(string_view value) {
    NSString* s = [[NSString alloc] initWithBytes:value.data() length:value.size() encoding:NSUTF8StringEncoding];
    if (!s) throw Invalid("Expected UTF-8");
    return s;
}
string utf8(NSString* s) {
    if (!s.length) return {};
    auto data = [s dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:YES];
    return string(static_cast<const char*>(data.bytes), data.length);
}
NSString* trim(NSString* s) {
    return [s stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
}
}
