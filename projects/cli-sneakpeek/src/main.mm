#include "core/commands.hpp"
#include "core/mcp.hpp"

int sneakpeek::SneakPeek::run_mcp(const cli_contract::detail::Json& launch) {
    using cli_contract::mcp::Access;
    return cli_contract::mcp::serve(launch, {
        {"static-from-image", "Create a WebP thumbnail from an image.", Access::edit},
        {"static-from-video", "Save a frame at a given time as a WebP thumbnail.", Access::edit},
        {"static-from-document", "Render a document page as a WebP thumbnail.", Access::edit},
        {"animated-from-video", "Create an animated WebP preview from a video.", Access::edit},
        {"animated-from-document", "Create an animated WebP preview from document pages.", Access::edit},
        {"contact-sheet-from-video", "Create a WebP contact sheet of video frames with optional timestamps.", Access::edit},
        {"sprite-sheet-from-video", "Sample a video into one or more WebP sprite sheets.", Access::edit},
        {"waveform-image-from-audio", "Draw an audio waveform as a WebP image.", Access::edit},
        {"waveform-data-from-audio", "Save audio waveform points to a JSON file.", Access::edit},
        {"sample-from-audio", "Create an MP3 sample from the selected audio interval.", Access::edit},
        {"artwork-from-audio", "Save embedded cover art as a WebP thumbnail.", Access::edit},
    });
}

int main(int argc, char* argv[]) {
    @autoreleasepool {
        return cli_contract::run(argc, argv, sneakpeek::SneakPeek{});
    }
}
