from html.parser import HTMLParser
from pathlib import Path

from helpers.documents import documentation_lines
from helpers.paths import Finding
from helpers.tooling import inspect_files


class HtmlLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lines = set()

    def handle_starttag(self, tag, attrs):
        if any(name in {"href", "src", "srcset", "xlink:href"} for name, _ in attrs):
            self.lines.add(self.getpos()[0])


def check(workspace):
    helper = Path(__file__).parent.parent / "helpers" / "document-links.js"
    files = [str(path) for path, _ in documentation_lines(workspace)]
    for path, result in inspect_files(["node", helper], files).items():
        lines = set(result["lines"])
        for start, fragment in result["html"]:
            parser = HtmlLinks()
            parser.feed(fragment)
            parser.close()
            lines.update(start + line - 1 for line in parser.lines)
        for line in sorted(lines):
            yield Finding(path, "Keep docs/ self-contained. Replace the link, image or reference definition "
                          "with the explanation a reader needs here. Filenames and paths can appear as plain "
                          "text or inline code.", line)
