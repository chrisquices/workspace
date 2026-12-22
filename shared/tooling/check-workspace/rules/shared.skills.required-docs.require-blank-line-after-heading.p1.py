from helpers.skills import expect_line


check = expect_line(
    7, "",
    "Leave line 7 completely empty between ## Required Docs and its first list item on line 8.",
)
