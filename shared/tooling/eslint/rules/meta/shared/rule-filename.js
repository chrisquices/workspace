
// Filename shape is category-subject-policy-constraint-P<number>.js.
// This helper separates the descriptive name from its numeric priority suffix.
// The owning meta rules define allowed categories, subjects, and policy keywords.

import { basename } from 'node:path';

export function matchRulePrefix(name, values) {
    return values.toSorted(function (left, right) {
        return right.length - left.length;
    }).find(function (value) {
        return name === value || name.startsWith(`${value}-`);
    }) ?? null;
}

export function ruleFilename(path) {
    const filename = basename(path);
    const stem = basename(filename, '.js');
    const match = /^(.+)-P(\d+)$/u.exec(stem);

    return {
        filename: filename,
        name: match ? match[1] : stem,
        priority: match ? Number(match[2]) : null,
    };
}
