import { createHeadlessValidationGuardsRule } from "#eslint/helpers/create-headless-validation-guards-rule.js";

export default createHeadlessValidationGuardsRule("config", "validateConfig", false, true);
