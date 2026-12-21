#include "document.hpp"

#import <Foundation/Foundation.h>

#include <archive.h>
#include <archive_entry.h>

// The macOS SDK exports GitHub's cmark parser without its C headers.
extern "C" {
struct cmark_parser;
struct cmark_node;
struct cmark_llist;
struct cmark_syntax_extension;
void cmark_gfm_core_extensions_ensure_registered();
cmark_syntax_extension* cmark_find_syntax_extension(const char*);
cmark_parser* cmark_parser_new(int);
int cmark_parser_attach_syntax_extension(cmark_parser*, cmark_syntax_extension*);
void cmark_parser_feed(cmark_parser*, const char*, std::size_t);
cmark_node* cmark_parser_finish(cmark_parser*);
cmark_llist* cmark_parser_get_syntax_extensions(cmark_parser*);
void cmark_parser_free(cmark_parser*);
cmark_node* cmark_node_first_child(cmark_node*);
cmark_node* cmark_node_next(cmark_node*);
const char* cmark_node_get_type_string(cmark_node*);
void cmark_node_free(cmark_node*);
char* cmark_render_html(cmark_node*, int, cmark_llist*);
}

namespace sneakpeek::document {
namespace {

[[noreturn]] void unsupported() {
    throw Failure{ErrorId::UnsupportedInput, "The input is not a supported document."};
}

Text open_document(Text mime) {
    if (mime == "application/vnd.oasis.opendocument.text") return "odt";
    if (mime == "application/vnd.oasis.opendocument.spreadsheet") return "ods";
    if (mime == "application/vnd.oasis.opendocument.presentation") return "odp";
    if (mime == "application/vnd.oasis.opendocument.graphics") return "odg";
    if (mime == "application/vnd.oasis.opendocument.text-template") return "ott";
    if (mime == "application/vnd.oasis.opendocument.spreadsheet-template") return "ots";
    if (mime == "application/vnd.oasis.opendocument.presentation-template") return "otp";
    if (mime == "application/vnd.oasis.opendocument.graphics-template") return "otg";
    return {};
}

Text zipped_office(Text bytes) {
    std::unique_ptr<archive, decltype(&archive_read_free)> reader(archive_read_new(), archive_read_free);
    auto* zip = reader.get();
    if (!zip || archive_read_support_format_zip_seekable(zip) != ARCHIVE_OK ||
        archive_read_open_memory(zip, bytes.data(), bytes.size()) != ARCHIVE_OK) unsupported();
    bool types = false, content = false;
    Text ooxml, odf;
    archive_entry* entry = nullptr;
    while (archive_read_next_header(zip, &entry) == ARCHIVE_OK) {
        check_cancelled();
        const auto* filename = archive_entry_pathname(entry);
        if (!filename) unsupported();
        const Text name(filename);
        if (name == "[Content_Types].xml") types = true;
        if (name == "word/document.xml") ooxml = "docx";
        if (name == "xl/workbook.xml") ooxml = "xlsx";
        if (name == "xl/workbook.bin") ooxml = "xlsb";
        if (name == "ppt/presentation.xml") ooxml = "pptx";
        if (name == "content.xml") content = true;
        if (name == "mimetype") {
            char mime[128];
            const auto length = archive_read_data(zip, mime, sizeof(mime));
            if (length > 0) odf = open_document(Text(mime, length));
        }
        if (types && !ooxml.empty()) return ooxml;
        if (content && !odf.empty()) return odf;
    }
    unsupported();
}

bool markup(Text s) {
    auto i = s.find_first_not_of(" \t\r\n");
    if (i == Text::npos || s[i] != '<') return false;
    s.remove_prefix(i + 1);
    const auto tag = s.substr(0, s.find_first_of(" \r\n\t/>"));
    if (tag.size() > 12) return false;
    std::string lower(tag);
    for (char& c : lower) if (c >= 'A' && c <= 'Z') c += 'a' - 'A';
    constexpr Text tags = " !doctype html head meta body title style link article main div section header footer "
                          "span h1 h2 h3 h4 h5 h6 p ul ol table pre code blockquote b i strong em br img a ";
    return tags.find(" " + lower + " ") != Text::npos || s.substr(0, 3) == "!--";
}

std::string plain(Text text) {
    std::string body = "<pre style=\"white-space:pre-wrap;overflow-wrap:anywhere\">";
    for (char ch : text) {
        if (ch == '<') body += "&lt;";
        else if (ch == '>') body += "&gt;";
        else if (ch == '&') body += "&amp;";
        else body += ch;
    }
    return body + "</pre>";
}

std::string text_body(Text text) {
    cmark_gfm_core_extensions_ensure_registered();
    std::unique_ptr<cmark_parser, decltype(&cmark_parser_free)> parser(cmark_parser_new(0), cmark_parser_free);
    if (!parser) throw std::bad_alloc();
    for (const auto* name : {"table", "strikethrough", "tasklist", "autolink"}) {
        if (auto* extension = cmark_find_syntax_extension(name)) {
            cmark_parser_attach_syntax_extension(parser.get(), extension);
        }
    }
    cmark_parser_feed(parser.get(), text.data(), text.size());
    std::unique_ptr<cmark_node, decltype(&cmark_node_free)> root(cmark_parser_finish(parser.get()), cmark_node_free);
    if (!root) unsupported();

    // A paragraph of plain text is also valid Markdown. Preserve its whitespace
    // until there is actual structural or inline Markdown in the parse tree.
    bool formatted = false;
    for (auto* block = cmark_node_first_child(root.get()); block; block = cmark_node_next(block)) {
        const Text kind = cmark_node_get_type_string(block);
        if (kind != "paragraph" && kind != "html_block") formatted = true;
        for (auto* node = cmark_node_first_child(block); node; node = cmark_node_next(node)) {
            const Text tag = cmark_node_get_type_string(node);
            if (tag != "text" && tag != "softbreak" && tag != "html_inline") formatted = true;
        }
        if (formatted) break;
    }
    if (!formatted) return plain(text);
    std::unique_ptr<char, decltype(&free)> html(
        cmark_render_html(root.get(), 0, cmark_parser_get_syntax_extensions(parser.get())), free);
    if (!html) throw Failure{ErrorId::PreviewFailed, "Cannot convert Markdown to HTML."};
    return html.get();
}

}

Text Input::office_extension() const {
    if (bytes.substr(0, 4) == "PK\x03\x04") return zipped_office(bytes);
    if (bytes.substr(0, 8) == "\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1") {
        // Legacy Office stream names are stored as UTF-16LE in the compound directory.
        auto has = [&](std::u16string_view name) {
            return bytes.find(Text(reinterpret_cast<const char*>(name.data()), name.size() * sizeof(char16_t))) != Text::npos;
        };
        if (has(u"WordDocument")) return "doc";
        if (has(u"PowerPoint Document")) return "ppt";
        if (has(u"Workbook") || has(u"Book")) return "xls";
        unsupported();
    }
    if (bytes.substr(0, 5) == "{\\rtf") return "rtf";
    const auto head = bytes.substr(0, 4096);
    if (head.find("<office:document") != Text::npos) {
        if (head.find("application/vnd.oasis.opendocument.text") != Text::npos) return "fodt";
        if (head.find("application/vnd.oasis.opendocument.spreadsheet") != Text::npos) return "fods";
        if (head.find("application/vnd.oasis.opendocument.presentation") != Text::npos) return "fodp";
        if (head.find("application/vnd.oasis.opendocument.graphics") != Text::npos) return "fodg";
    }
    return {};
}

std::string Input::html() const {
    const bool utf16 = bytes.substr(0, 2) == "\xff\xfe" || bytes.substr(0, 2) == "\xfe\xff";
    if (!utf16 && bytes.find('\0') != Text::npos) unsupported();
    NSString* string = [[NSString alloc] initWithBytes:bytes.data() length:bytes.size()
                                             encoding:utf16 ? NSUTF16StringEncoding : NSUTF8StringEncoding];
    if (!string) unsupported();
    Text text = bytes;
    __attribute__((objc_precise_lifetime)) NSData* encoded = nil;
    if (utf16) {
        encoded = [string dataUsingEncoding:NSUTF8StringEncoding];
        if (!encoded.length) unsupported();
        text = Text(static_cast<const char*>(encoded.bytes), encoded.length);
    }
    if (text.substr(0, 3) == "\xef\xbb\xbf") text.remove_prefix(3);
    for (unsigned char ch : text) {
        if (ch < 32 && ch != '\t' && ch != '\r' && ch != '\n' && ch != '\f') unsupported();
    }
    if (text.empty()) unsupported();
    constexpr auto policy = R"(<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">)";
    if (markup(text)) return policy + std::string(text);
    return std::string(policy) +
        "<style>@page{size:A4;margin:20mm}body{margin:0;overflow-wrap:anywhere}img{max-width:100%}"
        "pre{white-space:pre-wrap}table{border-collapse:collapse}td,th{padding:4px;border:1px solid #aaa}</style>" +
        text_body(text);
}

}
