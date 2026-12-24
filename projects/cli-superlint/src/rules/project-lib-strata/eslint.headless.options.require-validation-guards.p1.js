// @description Validate each options field separately before cross-field checks.
import { createHeadlessValidationGuardsRule } from "#eslint/create-headless-validation-guards-rule.js";

export default createHeadlessValidationGuardsRule("options", "validateOptions", true);
