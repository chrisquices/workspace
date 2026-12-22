from helpers.fixes import beside_heading
from helpers.skills import DOCS, expect_line


fix = beside_heading(DOCS, line_number=6)
check = expect_line(
    7, "",
    "Leave line 7 completely empty between ## Required Docs and its first list item on line 8.",
)
