from helpers.skills import expect_line


check = expect_line(
    5, "",
    "Leave line 5 empty after the closing metadata delimiter. Remove any spaces or tabs.",
)
