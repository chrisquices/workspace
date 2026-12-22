"""Index navigation and heading IDs once for the workspace's Markdown rules."""

from functools import lru_cache
from html.parser import HTMLParser
from itertools import chain
from pathlib import Path

from helpers.documents import documents, read_lines
from helpers.paths import Finding
from helpers.skills import skill_files
from helpers.tooling import inspect_files


class HtmlLinks(HTMLParser):
    def __init__(self, document, start):
        super().__init__()
        self.document = document
        self.start = start

    def handle_starttag(self, tag, attrs):
        line = self.start + self.getpos()[0] - 1
        for name, value in attrs:
            if name in {"href", "src", "srcset", "xlink:href"}:
                self.document["lines"].add(line)
            if value and name == "href" and "#" in value:
                self.document["links"].append((line, value))
            if value and (name == "id" or (tag == "a" and name == "name")):
                self.document["anchors"].add(value)


@lru_cache(maxsize=1)
def link_index(workspace):
    paths = chain(documents(workspace), skill_files(workspace))
    files = [str(path) for path in paths if path.suffix == ".md" and not isinstance(read_lines(path), Finding)]
    helper = Path(__file__).with_name("document-links.js")
    index = inspect_files(["node", helper], files)
    for document in index.values():
        document["lines"] = set(document["lines"])
        document["anchors"] = set(document["anchors"])
        for start, fragment in document.pop("html"):
            parser = HtmlLinks(document, start)
            parser.feed(fragment)
            parser.close()
    return index
