from helpers.skills import expect_line


check = expect_line(
    1, "---",
    "Put exactly --- on line 1, with no leading blank line, spaces or byte-order mark. Lines 1–4 are reserved for metadata.",
)
