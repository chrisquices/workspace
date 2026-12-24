// @description Validate each config field separately before cross-field checks.
import { createHeadlessValidationGuardsRule } from "#eslint/create-headless-validation-guards-rule.js";

export default createHeadlessValidationGuardsRule("config", "validateConfig", false, true);
