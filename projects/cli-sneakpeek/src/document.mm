#include "document.hpp"
#include "animated-preview.hpp"

#include <algorithm>
#include <cmath>
#include <dlfcn.h>
#include <limits>
#include <sys/mman.h>
#include <vector>

namespace sneakpeek::document {
namespace {

struct Mapping {
    Text bytes;

    Mapping(int fd, off_t length) {
        auto* address = mmap(nullptr, length, PROT_READ, MAP_PRIVATE, fd, 0);
        if (address == MAP_FAILED) throw Failure{ErrorId::UnreadableInput, "Cannot read the document."};
        bytes = Text(static_cast<const char*>(address), length);
    }
    Mapping(const Mapping&) = delete;
    Mapping& operator=(const Mapping&) = delete;
    ~Mapping() { munmap(const_cast<char*>(bytes.data()), bytes.size()); }
};

// Load only the PDFium C entry points from the embedded LibreOffice distribution.
class Pdfium {
    std::unique_ptr<void, decltype(&dlclose)> library;
    template<class Function>
    Function symbol(const char* name) const {
        auto function = reinterpret_cast<Function>(dlsym(library.get(), name));
        if (!function) throw Failure{ErrorId::HelperUnavailable, "Missing PDFium entry point " + std::string(name) + "."};
        return function;
    }
    void (*shutdown)() = nullptr;

public:
    explicit Pdfium(const fs::path& root)
        : library(dlopen((root / "LibreOffice.app/Contents/Frameworks/libpdfiumlo.dylib").c_str(),
                         RTLD_NOW | RTLD_LOCAL | RTLD_FIRST), dlclose) {
        if (!library) throw Failure{ErrorId::HelperUnavailable, "Cannot load the embedded PDFium library."};
        shutdown = symbol<void(*)()>("FPDF_DestroyLibrary");
        symbol<void(*)()>("FPDF_InitLibrary")();
    }

    ~Pdfium() { shutdown(); }

    Response render(const StaticPreview& preview, Text bytes, const Pages& pages) const {
        auto load = symbol<void*(*)(const void*, std::size_t, const char*)>("FPDF_LoadMemDocument64");
        auto close = symbol<void(*)(void*)>("FPDF_CloseDocument");
        std::unique_ptr<void, decltype(close)> pdf(load(bytes.data(), bytes.size(), nullptr), close);
        if (!pdf) throw Failure{ErrorId::UnsupportedInput, "Cannot open the PDF. It may be damaged or password protected."};

        const int count = symbol<int(*)(void*)>("FPDF_GetPageCount")(pdf.get());
        if (count < 1) throw Failure{ErrorId::PreviewFailed, "The document has no printable pages."};
        if (pages.first > count) {
            throw Failure{ErrorId::InvalidRange, "--page-number " + std::to_string(pages.first) +
                          " exceeds the printable page count of " + std::to_string(count) + "."};
        }
        if (pages.last() > count) {
            throw Failure{ErrorId::InvalidRange, "--page-count " + std::to_string(pages.count) +
                          " starting at --page-number " + std::to_string(pages.first) + " requires page " +
                          std::to_string(pages.last()) + ". The document has " + std::to_string(count) +
                          (count == 1 ? " printable page." : " printable pages.")};
        }

        WebPImage image;
        const int first = static_cast<int>(pages.first - 1);
        if (!pages.duration) {
            if (auto error = encode_page(pdf.get(), first, preview, CGSizeZero, image)) return *error;
            return preview.save_webp(image);
        }

        // Only contain can yield different frame sizes. Find the smallest canvas
        // enclosing all selected pages without keeping decoded pages in memory.
        CGSize canvas = CGSizeZero;
        if (preview.fit.value == "contain" && pages.count > 1) {
            auto size = symbol<int(*)(void*, int, double*, double*)>("FPDF_GetPageSizeByIndex");
            for (int i = 0; i < pages.count; ++i) {
                check_cancelled();
                double width, height;
                if (!size(pdf.get(), first + i, &width, &height)) {
                    throw Failure{ErrorId::PreviewFailed, "Cannot read the requested PDF page size."};
                }
                const auto layout = page_layout(preview, width, height);
                canvas.width = std::max<double>(canvas.width, layout.width);
                canvas.height = std::max<double>(canvas.height, layout.height);
            }
        }

        WebPAnimation animation(pages.count);
        for (int i = 0; i < pages.count; ++i) {
            check_cancelled();
            if (auto error = encode_page(pdf.get(), first + i, preview, canvas, image)) return *error;
            if (auto error = animation.append(image, (i + 1) * pages.duration.value())) return *error;
        }
        return animation.save(preview);
    }

private:
    static Layout page_layout(const StaticPreview& preview, double width, double height) {
        const auto invalid = Failure{ErrorId::PreviewFailed, "The document page has invalid dimensions."};
        if (!std::isfinite(width) || !std::isfinite(height) || width <= 0 || height <= 0) throw invalid;
        const auto layout = preview.layout(width, height, true);
        if (layout.image.size.width > std::numeric_limits<int>::max() ||
            layout.image.size.height > std::numeric_limits<int>::max()) throw invalid;
        return layout;
    }

    std::optional<Response> encode_page(void* pdf, int index, const StaticPreview& preview,
                                        CGSize canvas, WebPImage& image) const {
        auto loadPage = symbol<void*(*)(void*, int)>("FPDF_LoadPage");
        auto closePage = symbol<void(*)(void*)>("FPDF_ClosePage");
        std::unique_ptr<void, decltype(closePage)> page(loadPage(pdf, index), closePage);
        if (!page) throw Failure{ErrorId::PreviewFailed, "Cannot open the requested PDF page."};
        const float width = symbol<float(*)(void*)>("FPDF_GetPageWidthF")(page.get());
        const float height = symbol<float(*)(void*)>("FPDF_GetPageHeightF")(page.get());
        auto layout = page_layout(preview, width, height);
        if (canvas.width > 0) {
            layout.image.origin.x = std::floor((canvas.width - layout.width) / 2);
            layout.image.origin.y = std::floor((canvas.height - layout.height) / 2);
            layout.width = canvas.width;
            layout.height = canvas.height;
        }

        // Draw directly into the final canvas. Even a very wide cover crop stays bounded.
        const int stride = layout.width * 4;
        std::vector<std::uint8_t> pixels(static_cast<std::size_t>(stride) * layout.height);
        auto create = symbol<void*(*)(int, int, int, void*, int)>("FPDFBitmap_CreateEx");
        auto destroy = symbol<void(*)(void*)>("FPDFBitmap_Destroy");
        constexpr int bgra = 4;
        std::unique_ptr<void, decltype(destroy)> bitmap(
            create(layout.width, layout.height, bgra, pixels.data(), stride), destroy);
        if (!bitmap) throw Failure{ErrorId::PreviewFailed, "Cannot allocate the PDF page bitmap."};
        const int x = layout.image.origin.x;
        const int y = layout.height - CGRectGetMaxY(layout.image);
        const int w = layout.image.size.width, h = layout.image.size.height;
        auto fill = symbol<int(*)(void*, int, int, int, int, unsigned long)>("FPDFBitmap_FillRect");
        if (preview.fit.value == "pad") fill(bitmap.get(), 0, 0, layout.width, layout.height, 0xff181818);
        fill(bitmap.get(), x, y, w, h, 0xffffffff);
        constexpr int annotations = 1, reverseByteOrder = 0x10;
        auto draw = symbol<void(*)(void*, void*, int, int, int, int, int, int)>("FPDF_RenderPageBitmap");
        check_cancelled();
        draw(bitmap.get(), page.get(), x, y, w, h, 0, annotations | reverseByteOrder);
        return preview.encode_rgba(pixels.data(), layout, stride, image);
    }
};

Response render_document(const StaticPreview& preview, const Pages& pages) {
    Mapping source(preview.file.fd, preview.source.st_size);
    Workspace work;
    Input input{source.bytes};
    const auto header = source.bytes.substr(0, 1024);
    const auto first = header.find_first_not_of(" \r\n\t");
    if (first != Text::npos && header.substr(first, 5) == "%PDF-") {
        work.unpack("__pdf");
        return Pdfium(work.root).render(preview, source.bytes, pages);
    }
    if (const auto extension = input.office_extension(); !extension.empty()) {
        work.unpack("__pdf");
        work.unpack("__office");
        print_office(work, source.bytes, extension);
    } else {
        print_html(work, input.html(), pages.last());
        work.unpack("__pdf");
    }
    check_cancelled();
    Descriptor file(open((work.root / "document.pdf").c_str(), O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK));
    struct stat info{};
    if (file.fd < 0 || fstat(file.fd, &info) != 0 || !S_ISREG(info.st_mode) || info.st_size <= 0) {
        throw Failure{ErrorId::PreviewFailed, "The document renderer did not produce a printable PDF."};
    }
    Mapping pdf(file.fd, info.st_size);
    return Pdfium(work.root).render(preview, pdf.bytes, pages);
}

}

Response render(StaticPreview& preview, const Pages& pages) {
    if (auto error = preview.prepare()) return *error;
    try {
        return render_document(preview, pages);
    } catch (const Failure& error) {
        if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
        return Response::failure(error.id, error.message);
    } catch (const fs::filesystem_error&) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot prepare the document's temporary files.");
    }
}

}
