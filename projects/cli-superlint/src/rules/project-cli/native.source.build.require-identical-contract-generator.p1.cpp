// @description The local generator must match the CLI linter’s generator byte for byte. Notify the user immediately if it differs.

#include "project.hpp"
#include "resources.hpp"
#include <CommonCrypto/CommonDigest.h>

namespace cli {
void require_identical_contract_generator(Project &p) {
    const string path = "src/tools/generate_contract.py";
    if (!p.file(path))
        return;
    auto source = read(p.root / path);
    unsigned char digest[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(source.data(), static_cast<CC_LONG>(source.size()), digest);
    constexpr char hex[] = "0123456789abcdef";
    string hash;
    for (auto byte : digest) {
        hash += hex[byte >> 4];
        hash += hex[byte & 15];
    }
    if (hash != resources::generatorSha256)
        p.fail("Contract generator differs from the linter’s copy. Notify the user immediately.", path);
}
}
