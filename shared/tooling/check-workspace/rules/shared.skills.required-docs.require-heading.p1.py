from helpers.skills import expect_line


check = expect_line(
    6, "## Required Docs",
    "Put the exact level-two heading ## Required Docs on line 6, including the space after ##.",
)
