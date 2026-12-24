// @description The CLI must not download models, binaries or other dependencies at runtime.

#include "project.hpp"

namespace cli {
void ban_downloading_dependencies_at_runtime(Project &p) {
    p.scan(
        {R"re((?i)(?:(?<![\w.-])curl(?=[ \t'"])|(?<![\w.-])wget(?=[ \t'"]))(?:[^\n;|#&]|&(?!&))*?(?:\.(?:onnx|safetensors|gguf|pt|pth|ckpt|tflite|mlmodel|mlpackage|dylib|so|whl|exe)\b|(?<![a-z0-9])(?:models?|weights?|binar(?:y|ies)|dependenc(?:y|ies)|runtime|ffmpeg|ffprobe)(?:[_-]?(?:url|uri|path)\b|[\w.-]*\.(?:bin|zip|tar|tgz|gz|xz)\b)|/(?:releases/download/|ffmpeg\b|ffprobe\b)))re",
         R"re((?i)\b(?:(?:requests|httpx|aiohttp|urllib3)\.get|download|fetch|urlopen|urlretrieve|downloadTask|downloadFile)\s*\([^();,]*?(?:\.(?:onnx|safetensors|gguf|pt|pth|ckpt|tflite|mlmodel|mlpackage|dylib|so|whl|exe)\b|(?<![a-z0-9])(?:models?|weights?|binar(?:y|ies)|dependenc(?:y|ies)|runtime|ffmpeg|ffprobe)(?:[_-]?(?:url|uri|path)\b|[\w.-]*\.(?:bin|zip|tar|tgz|gz|xz)\b)|/(?:releases/download/|ffmpeg\b|ffprobe\b)))re",
         R"re(\b(?:hf_hub_download|snapshot_download|load_state_dict_from_url|torch\.hub\.download_url_to_file)\s*\()re",
         R"re((?i)\bdownload_?(?:models?|weights?|binar(?:y|ies)|dependenc(?:y|ies)|runtime|ffmpeg|ffprobe)\s*\()re"},
        "Fetch required resources during the build and embed them in the executable.", true);
}
}
