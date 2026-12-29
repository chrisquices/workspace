#import <Carbon/Carbon.h>
#include "../commands/verification.hpp"
#include <algorithm>

namespace hearsay {
TextTarget TextTarget::current(const Focus& focus) {
    return {focus,focus.pid>0 ? attribute(application(focus.pid),kAXFocusedUIElementAttribute) : nil};
}

bool TextTarget::sameField(const TextTarget& other) const {
    return focus==other.focus && (field==other.field || [field isEqual:other.field]);
}

static NSString *validatedText(const TextTarget& target,const string& text) {
    requireAccessibility();
    if (target.focus.pid<=0 || !target.sameField(TextTarget::current(frontmost()))) throw CommandFailure("focus-changed","Focus changed before text insertion.");
    if (IsSecureEventInputEnabled() || [attribute(target.field,kAXSubroleAttribute) isEqual:@"AXSecureTextField"])
        throw CommandFailure("secure-input","Cannot type into secure input.");
    NSString *value=[NSString stringWithUTF8String:text.c_str()];
    if (!value) throw std::runtime_error("Invalid UTF-8 text.");
    if ([value rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location!=NSNotFound)
        throw std::runtime_error("Cannot type control characters. Send a key command separately.");
    return value;
}

// Chromium editors can ignore a successful AX write or a multi-character key event.
static void postText(const TextTarget& target,NSString *value,bool dictating) {
    for (NSUInteger i=0;i<value.length;) {
        if (i && (!target.sameField(TextTarget::current(frontmost())) || IsSecureEventInputEnabled()))
            throw CommandFailure("focus-changed","Focus changed during text insertion.");
        UniChar chars[20];
        NSUInteger count=dictating ? 1 : std::min<NSUInteger>(std::size(chars),value.length-i);
        if (CFStringIsSurrogateHighCharacter([value characterAtIndex:i+count-1]))
            count=dictating ? 2 : count-1;
        [value getCharacters:chars range:NSMakeRange(i,count)];
        for (bool down:{true,false}) {
            auto event=CGEventCreateKeyboardEvent(nullptr,0,down);
            if (!event) throw std::runtime_error("Cannot create text event");
            CGEventSetFlags(event,0);
            CGEventKeyboardSetUnicodeString(event,count,chars);
            if (dictating) CGEventPost(kCGHIDEventTap,event);
            else CGEventPostToPid(target.focus.pid,event);
            CFRelease(event);
        }
        i+=count;
    }
}

void TextTarget::type(const string& text) const {
    if (!text.empty()) postText(*this,validatedText(*this,text),true);
}

void TextTarget::insert(const string& text) const {
    if (text.empty()) return;
    NSString *value=validatedText(*this,text);
    if (field && AXUIElementSetAttributeValue((__bridge AXUIElementRef)field,kAXSelectedTextAttribute,
                                               (__bridge CFTypeRef)value)==kAXErrorSuccess) return;
    postText(*this,value,false);
}

} // namespace hearsay
