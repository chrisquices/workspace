"""Match literal download expressions in tracked source files."""


# Match command names in shell commands and quoted argument lists.
CURL = r"""(?<![\w.-])curl(?=[ \t'"])"""
WGET = r"""(?<![\w.-])wget(?=[ \t'"])"""
ARGS = r"(?:[^\n;|#&]|&(?!&))*?"
HTTP_CALL = r"\b(?:requests|httpx|aiohttp|urllib3)\.(?:get|post|put|patch|head|delete|request|stream)\s*\("
