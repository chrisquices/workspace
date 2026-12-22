from helpers.skills import expect_line


check = expect_line(
    4, "---",
    "Close metadata with exactly --- on line 4. Keep only name on line 2 and description on line 3. "
    "Preserve attribution and licensing in the reference document.",
)
