// @description The built page must embed its assets and data.
import { siteRule } from "#eslint/site-references.js";

export default siteRule(
    "dist/index.html",
    "Require a self-contained dist/index.html.",
    "The built page still loads '{{url}}'. Embed it in dist/index.html during the build.",
    function (ref) { return (!ref.anchor); },
);
