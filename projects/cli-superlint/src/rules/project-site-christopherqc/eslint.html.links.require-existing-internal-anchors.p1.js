// @description Each internal fragment link must name a target on the page.
import { siteRule } from "#eslint/site-references.js";

export default siteRule(
    "src/index.html",
    "Require internal anchor links to resolve.",
    "No target exists for '{{url}}'. Correct the fragment or add the matching id.",
    function (ref, ids) { return (ref.anchor && !ids.has(ref.anchor) && ref.anchor.toLowerCase() !== "top"); },
);
