#include "document.hpp"

#include <archive.h>
#include <archive_entry.h>
#include <mach-o/getsect.h>
#include <mach-o/ldsyms.h>

namespace sneakpeek::document {

Workspace::Workspace() {
    auto name = (fs::canonical(fs::temp_directory_path()) / "sneakpeek.XXXXXXXX").string();
    if (!mkdtemp(name.data())) throw Failure{ErrorId::PreviewFailed, "Cannot create a private document workspace."};
    root = name;
}

Workspace::~Workspace() {
    std::error_code error;
    fs::remove_all(root, error);
}

// Only the signed runtimes persist. Each input, output and profile has a fresh workspace.
const fs::path& runtime_root(const char* section) {
    static Workspace runtime;
    static std::set<std::string> unpacked;
    if (!unpacked.count(section)) {
        runtime.unpack(section);
        unpacked.emplace(section);
    }
    return runtime.root;
}

void Workspace::unpack(const char* section) const {
    check_cancelled();
    unsigned long length = 0;
    auto* data = getsectiondata(&_mh_execute_header, "__DOCUMENTS", section, &length);
    std::unique_ptr<archive, decltype(&archive_read_free)> reader(archive_read_new(), archive_read_free);
    auto* source = reader.get();
    const Failure invalid{ErrorId::HelperUnavailable, "Cannot open the embedded document runtime."};
    if (!data || !length || !source) throw invalid;
    if (Text(section) == "__chromium") {
        archive_read_support_format_zip_seekable(source);
    } else {
        archive_read_support_filter_gzip(source);
        archive_read_support_format_tar(source);
    }
    if (archive_read_open_memory(source, data, length) != ARCHIVE_OK) throw invalid;

    // Only signed embedded payloads are extracted. User documents are never unpacked here.
    auto safe = [](const fs::path& name) {
        return !name.empty() && name.is_relative() && *name.lexically_normal().begin() != "..";
    };
    archive_entry* entry = nullptr;
    for (;;) {
        check_cancelled();
        const int status = archive_read_next_header(source, &entry);
        if (status == ARCHIVE_EOF) break;
        if (status != ARCHIVE_OK || !archive_entry_pathname(entry) || archive_entry_hardlink(entry)) throw invalid;
        fs::path name(archive_entry_pathname(entry));
        if (!safe(name)) throw invalid;
        const auto kind = archive_entry_filetype(entry);
        if (kind == AE_IFLNK) {
            const char* link = archive_entry_symlink(entry);
            if (!link || !safe(name.parent_path() / link)) throw invalid;
        } else if (kind != AE_IFREG && kind != AE_IFDIR) {
            throw invalid;
        }
        archive_entry_set_pathname(entry, (root / name).c_str());
        constexpr int flags = ARCHIVE_EXTRACT_SECURE_NODOTDOT | ARCHIVE_EXTRACT_SECURE_SYMLINKS;
        if (archive_read_extract(source, entry, flags) != ARCHIVE_OK) {
            throw Failure{ErrorId::HelperUnavailable, "Cannot extract the embedded document runtime."};
        }
    }
}

}
