"""Reject recognizable model, binary and dependency downloads in runtime code."""

import re

from helpers.downloads import ARGS, CURL, WGET
from helpers.scan import check_runtime


# A generic network request needs evidence that the payload is a dependency.
RESOURCE = r"(?:models?|weights?|binar(?:y|ies)|dependenc(?:y|ies)|runtime|ffmpeg|ffprobe)"
ASSET = (
    r"(?:\.(?:onnx|safetensors|gguf|pt|pth|ckpt|tflite|mlmodel|mlpackage|dylib|so|whl|exe)\b"
    rf"|(?<![a-z0-9]){RESOURCE}(?:[_-]?(?:url|uri|path)\b|[\w.-]*\.(?:bin|zip|tar|tgz|gz|xz)\b)"
    r"|/(?:releases/download/|ffmpeg\b|ffprobe\b))"
)
FETCH = (
    r"\b(?:(?:requests|httpx|aiohttp|urllib3)\.get|download|fetch|urlopen|urlretrieve|"
    r"downloadTask|downloadFile)\s*\("
)
PATTERNS = (
    re.compile(rf"(?:{CURL}|{WGET}){ARGS}{ASSET}", re.I),
    re.compile(rf"{FETCH}[^();,]*?{ASSET}", re.I),
    re.compile(r"\b(?:hf_hub_download|snapshot_download|load_state_dict_from_url|torch\.hub\.download_url_to_file)\s*\("),
    re.compile(rf"\bdownload_?{RESOURCE}\s*\(", re.I),
)


def check(root):
    return check_runtime(root, PATTERNS, "Fetch required resources during the build and embed them in the executable.")
