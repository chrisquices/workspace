#pragma once
#import <Foundation/Foundation.h>
#include "core.hpp"

namespace gm {
NSString* ns(string_view value);
string utf8(NSString* s);
NSString* trim(NSString* s);
}
