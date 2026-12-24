#import <Foundation/Foundation.h>
#include "skill_directories.hpp"

namespace workspace {
bool isSkillFilename(const Path &name) {
    @autoreleasepool {
        NSString *text = [NSString stringWithUTF8String:name.c_str()];
        return text && [text caseInsensitiveCompare:@"SKILL.md"] == NSOrderedSame;
    }
}

static NSString *decode(const std::string &text) {
    return [[NSString alloc] initWithBytes:text.data() length:text.size() encoding:NSUTF8StringEncoding];
}

bool validUtf8(const std::string &text) {
    @autoreleasepool {
        return decode(text) != nil;
    }
}

std::string trimWhitespace(const std::string &text) {
    @autoreleasepool {
        NSString *value =
            [decode(text) stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
        return std::string(value.UTF8String, [value lengthOfBytesUsingEncoding:NSUTF8StringEncoding]);
    }
}
}

namespace workspace {
std::string lowercase(const std::string &value) {
    @autoreleasepool {
        return [decode(value) lowercaseString].UTF8String;
    }
}

std::string referenceTitle(const Path &file) {
    @autoreleasepool {
        NSMutableArray<NSString *> *words = [NSMutableArray array];
        for (NSString *word in [decode(file.stem().string()) componentsSeparatedByString:@"-"]) {
            if (!word.length) {
                [words addObject:@""];
                continue;
            }
            auto first = [word rangeOfComposedCharacterSequenceAtIndex:0];
            [words addObject:[[[word substringWithRange:first] capitalizedString]
                                 stringByAppendingString:[[word substringFromIndex:NSMaxRange(first)]
                                                             lowercaseString]]];
        }
        return [words componentsJoinedByString:@" "].UTF8String;
    }
}
}
