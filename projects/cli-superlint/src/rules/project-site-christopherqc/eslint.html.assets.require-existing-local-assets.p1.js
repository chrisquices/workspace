// @description Referenced local assets must exist inside the site source.
import { siteRule } from "#eslint/site-references.js";

export default siteRule(
    "src/index.html",
    "Require local assets referenced by the page to exist.",
    "Missing local asset '{{url}}'. Restore the file or update its reference.",
    function (ref) { return (ref.missing); },
);
