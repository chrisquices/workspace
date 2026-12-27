#pragma once
#include "core.hpp"
#include <array>
#include <CoreGraphics/CoreGraphics.h>

namespace gm {
struct Box { float left, top, right, bottom; };
struct Joint { float x, y, score; };
using Skeleton = std::array<Joint,17>;
struct Person {
    Box box;
    Skeleton joints;
};
struct Pose {
    int width=0, height=0;
    vector<Person> people;
};
Pose locatePeople(Network&, CGImageRef image);
vector<string> orderPoses(vector<std::pair<string,Pose>> images, bool descending);
}
