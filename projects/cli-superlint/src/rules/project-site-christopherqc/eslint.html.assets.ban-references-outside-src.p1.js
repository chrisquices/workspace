// @description Keep local references inside src, including targets reached through symlinks.
import { siteRule } from "#eslint/site-references.js";

export default siteRule(
    "src/index.html",
    "Keep local assets inside src.",
    "Local reference '{{url}}' points outside src. Use a file inside the site source.",
    function (ref) { return (ref.outside); },
);
