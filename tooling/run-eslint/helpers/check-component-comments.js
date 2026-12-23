import { getPreviousNonWhitespaceToken } from "#eslint/helpers/get-previous-non-whitespace-token.js";
import { matchComponentStructure } from "#eslint/helpers/match-component-structure.js";
import { getComponentStructureEntry } from "#eslint/helpers/get-component-structure-entry.js";
import { walkComponentStructure } from "#eslint/helpers/walk-component-structure.js";
import { matchesVueComponentName } from "#eslint/helpers/matches-vue-component-name.js";
import { getVueAttributeBindings } from "#eslint/helpers/get-vue-attribute-bindings.js";
import { isImportedLucideIcon } from "#eslint/helpers/is-imported-lucide-icon.js";
import { getComponentLabel } from "#eslint/helpers/get-component-label.js";
import { toTitleCase } from "#eslint/helpers/title-case.js";

const commentBans = new WeakMap();

// Register active rules before visiting nodes, including bans owned by another component family.
export function registerComponentCommentBans(sourceCode, root) {
    const entries = [root];

    for (const entry of entries) entries.push(...(entry.children ?? []));

    if (!entries.some(function (entry) { return (entry.noDirectChildComments); })) {
        return;
    }

    if (!commentBans.has(sourceCode)) {
        commentBans.set(sourceCode, new WeakSet());
    }

    const bannedParents = commentBans.get(sourceCode);
    const nodes = [sourceCode.ast.templateBody].filter(Boolean);

    for (const node of nodes) {
        nodes.push(...node.children.filter(function (child) { return (child.type === "VElement"); }));

        const entry = getComponentStructureEntry(root, node, sourceCode);

        if (!entry) continue;

        for (const instance of walkComponentStructure(matchComponentStructure(entry, node, null, sourceCode))) {
            if (instance.entry.noDirectChildComments) {
                bannedParents.add(instance.node);
            }
        }
    }
}

const nativeTextElements = new Set([
    "a",
    "abbr",
    "b",
    "bdi",
    "bdo",
    "br",
    "cite",
    "code",
    "data",
    "del",
    "div",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "i",
    "ins",
    "kbd",
    "label",
    "mark",
    "p",
    "q",
    "s",
    "samp",
    "small",
    "span",
    "strong",
    "sub",
    "sup",
    "time",
    "u",
    "var",
]);

function literalText(sourceCode, node, boundaries, owner) {
    const fragments = [];

    function collect(element) {
        if (boundaries.has(element)) return false;

        if (["script", "style", "slot", "component", "svg", "math"].includes(element.rawName)) {
            return false;
        }

        // Read authored slot text through arbitrary wrappers. Unknown bindings
        // and text overrides prevent a reliable literal label at any depth.
        const bindings = getVueAttributeBindings(sourceCode, element);

        if (!bindings || bindings.uncertain || [...bindings.attributes.keys()].some(function (name) {
            return ((
                ["innerhtml", "textcontent"].includes(name.toLowerCase())
            ));
        })) {
            return false;
        }

        if (element.startTag.attributes.some(function (attribute) {
            return (attribute.directive
                && ["text", "html", "slot"].includes(attribute.key.name.name));
        })) {
            return false;
        }

        // Textless imported icons do not contribute to a label, including
        // conditional icons. Keep the existing alias and scoped-binding checks.
        if (isImportedLucideIcon(element, sourceCode)) {
            return element.children.every(function (child) {
                return ((
                    child.type === "VText" && /^[\t \r\n\f]*$/u.test(child.value)
                ));
            });
        }

        if (element !== owner && element.startTag.attributes.some(function (attribute) {
            return (attribute.directive
                && ["if", "else-if", "else", "for", "show"].includes(attribute.key.name.name));
        })) {
            return false;
        }

        const label = getComponentLabel(sourceCode, element);

        if (label) {
            if (!label.text) return false;

            fragments.push(label.text);

            return true;
        }

        const start = fragments.length;

        for (const child of element.children) {
            if (child.type === "VText") {
                fragments.push(child.value);
            } else if (child.type === "VExpressionContainer") {
                return false;
            } else if (child.type === "VElement") {
                if (!collect(child)) return false;

                if (child.rawName === "br") {
                    fragments.push(" ");
                }
            }
        }

        // An empty unknown component may generate its own text. Only infer
        // through wrappers that supply literal text or known text elements.
        return nativeTextElements.has(element.rawName) || Boolean(fragments
            .slice(start)
            .join("")
            .trim(),
        );
    }

    if (!collect(node)) return undefined;

    return fragments
        .join("")
        .replace(/\s+/g, " ")
        .trim() || undefined;
}

function attributeText(node, name, owner) {
    const camelize = function (value) { return (value.replace(/-([a-z])/g, function (_, letter) { return (letter.toUpperCase()); })); };

    const literalString = function (expression) {
        if (expression?.type === "Literal" && typeof expression.value === "string") {
            return expression.value;
        }

        if (expression?.type === "TemplateLiteral" && !expression.expressions.length) {
            return expression.quasis[0].value.cooked;
        }
    };

    const target = camelize(name);
    let text;

    for (const attribute of node.startTag.attributes) {
        if (!attribute.directive) {
            if (camelize(attribute.key.rawName) === target) {
                text = attribute.value?.value;
            }

            continue;
        }

        const directive = attribute.key.name.name;

        if (node !== owner && ["if", "else-if", "else", "for", "show"].includes(directive)) {
            return undefined;
        }

        if (!["bind", "model"].includes(directive)) {
            continue;
        }

        const argument = attribute.key.argument;
        let key;

        if (!argument && directive === "model") {
            key = "modelValue";
        } else {
            key = argument?.type === "VIdentifier" ? argument.rawName : literalString(argument?.expression);
        }

        // A spread or unknown key can replace an earlier attribute. Later explicit values remain usable.
        if (key === undefined) {
            text = undefined;
        } else if (camelize(key) === target) {
            text = directive === "bind" ? literalString(attribute.value?.expression) : undefined;
        }
    }

    return text
        ?.replace(/\s+/g, " ")
        .trim() || undefined;
}

function hasActiveComment(sourceCode, instance) {
    const comment = instance.entry.comment;

    if (!comment) return false;

    if (commentBans
        .get(sourceCode)
        ?.has(instance.beforeNode.parent)) {
        return false;
    }

    if (!comment.notWithin.length) return true;

    for (let parent = instance.node.parent; parent; parent = parent.parent) {
        if (comment.notWithin.some(function (name) { return (matchesVueComponentName(parent, name)); })) {
            return false;
        }
    }

    return true;
}

function sourceText(sourceCode, instance) {
    const candidates = [];
    const boundaries = new Set();
    const pending = [instance];

    while (pending.length) {
        const candidate = pending.pop();

        if (candidate.external) {
            boundaries.add(candidate.beforeNode);

            continue;
        }

        // An active declaration owns its subtree even when its comment is missing or optional.
        if (candidate !== instance && hasActiveComment(sourceCode, candidate)) {
            boundaries.add(candidate.beforeNode);

            continue;
        }

        candidates.push(candidate);
        pending.push(...[...candidate.children].reverse());
    }

    for (const candidate of candidates) {
        for (const source of candidate.entry.commentSources) {
            const text = source === "comment-source"
                ? literalText(sourceCode, candidate.node, boundaries, instance.node)
                : attributeText(candidate.node, source.slice("comment-source:".length), instance.node);

            if (text) {
                return {
                    text: text,
                    description: candidate.entry.name.endsWith("Description"),
                };
            }
        }
    }

    return undefined;
}

function standaloneComment(sourceCode, tokenStore, node) {
    const comment = getPreviousNonWhitespaceToken(tokenStore, node);

    if (comment?.type !== "HTMLComment"
        || comment.loc.end.line !== node.loc.start.line - 1
        || sourceCode.lines[comment.loc.start.line - 1]
            .slice(0, comment.loc.start.column)
            .trim()
            || sourceCode.lines[comment.loc.end.line - 1]
                .slice(comment.loc.end.column)
                .trim()) {
        return undefined;
    }

    return comment;
}

function referencedComment(sourceCode, tokenStore, instance, matchers) {
    const reference = instance.entry.comment.from;
    const group = instance.groups.get(reference.scopePath);
    let scope = instance;

    if (reference.group) {
        while (scope.parent && scope.groups.get(reference.scopePath) === group) scope = scope.parent;
    } else {
        while (scope.parent && scope.entry.path !== reference.scopePath) scope = scope.parent;
    }

    const candidates = [...walkComponentStructure(scope)].filter(function (candidate) {
        return (reference.paths.has(candidate.entry.path)
            && (!reference.group || candidate.groups.get(reference.scopePath) === group));
    });
    const matcher = Object.hasOwn(matchers, reference.name) ? matchers[reference.name] : undefined;
    let matching;

    if (matcher) {
        matching = matcher({
            sourceCode: sourceCode,
            instance: instance,
            candidates: candidates,
            scope: scope,
        });
    } else if (candidates.length === 1) {
        matching = candidates[0];
    }

    if (!matching || !candidates.includes(matching) || commentBans
        .get(sourceCode)
        ?.has(matching.beforeNode.parent)) {
        return undefined;
    }

    const text = standaloneComment(sourceCode, tokenStore, matching.beforeNode)?.value.trim();

    // Copy authored text, but never propagate tooling directives into another component.
    return text && !/^(?:eslint(?:\b|-)|@(?:vue|ts)-)/.test(text) ? text : undefined;
}

export function checkComponentComments(context, instance, matchers = {}, commentPolicy) {
    const activeComment = hasActiveComment(context.sourceCode, instance);

    if (!activeComment && !instance.entry.noDirectChildComments) {
        return;
    }

    const sourceCode = context.sourceCode;
    const tokenStore = sourceCode.parserServices.getTemplateBodyTokenStore?.();

    if (!tokenStore) return;

    let node = instance.node;

    if (!instance.external && instance.entry.noDirectChildComments && node.endTag) {
        let preservesWhitespace = false;

        for (let parent = node; parent?.type === "VElement"; parent = parent.parent) {
            if (["pre", "textarea", "script", "style"].includes(parent.rawName)
                || parent.startTag.attributes.some(function (attribute) { return (attribute.directive && attribute.key.name.name === "pre"); })) {
                preservesWhitespace = true;
                break;
            }
        }

        const children = node.children.filter(function (child) { return (child.type === "VElement"); });

        for (const comment of tokenStore.getTokensBetween(node.startTag, node.endTag, {
            includeComments: true,
        })) {
            if (comment.type !== "HTMLComment" || children.some(function (child) {
                return ((
                    child.range[0] <= comment.range[0] && comment.range[1] <= child.range[1]
                ));
            })) {
                continue;
            }

            context.report({
                loc: comment.loc,
                messageId: "directChildComment",
                data: {
                    element: node.rawName,
                },

                fix(fixer) {
                    const start = sourceCode.getIndexFromLoc({
                        line: comment.loc.start.line,
                        column: 0,
                    });
                    const before = sourceCode.text.slice(start, comment.range[0]);
                    const after = sourceCode.text
                        .slice(comment.range[1])
                        .match(/^[\t ]*(?:\r\n|\r|\n|$)/);

                    // Remove an entire standalone comment line; preserve text around inline comments.
                    return !preservesWhitespace && /^[\t ]*$/.test(before) && after
                        ? fixer.removeRange([start, comment.range[1] + after[0].length])
                        : fixer.remove(comment);
                },
            });
        }
    }

    if (!activeComment) return;

    node = instance.beforeNode;
    const comment = standaloneComment(sourceCode, tokenStore, node);

    if (!comment && !instance.entry.comment.required) {
        return;
    }

    const fixedText = instance.entry.comment.text;
    const from = instance.entry.comment.from;
    const policy = commentPolicy?.(instance);
    const source = !policy && !from && fixedText === undefined ? sourceText(sourceCode, instance) : undefined;
    let expected;

    if (policy) {
        expected = policy.expected;
    } else if (from) {
        expected = referencedComment(sourceCode, tokenStore, instance, matchers);
    } else {
        expected = (fixedText ?? source?.text)?.replace(
            /--|[<>]/g,
            function (part) {
                if (part === "--") return "&#45;&#45;";

                return part === "<" ? "&lt;" : "&gt;";
            },
        );
    }

    const titleCase = instance.entry.comment.titleCase && !source?.description && !from && !fixedText;

    if (titleCase && expected) {
        expected = toTitleCase(expected);
    }

    if (from && !expected) {
        context.report({
            loc: node.startTag.loc,
            messageId: "commentReferenceUnavailable",
            data: {
                element: node.rawName,
                source: from.name,
            },
        });

        return;
    }

    // Authored comments are sufficient when no source can provide reliable text.
    if (comment?.value.trim()) {
        const manual = titleCase && !expected;

        if (manual) {
            expected = toTitleCase(comment.value.trim());
        }

        if (expected && comment.value.trim() !== expected) {
            const mismatch = manual || fixedText !== undefined ? "commentFixed" : "commentMismatch";

            context.report({
                loc: comment.loc,
                messageId: from ? "commentReferenceMismatch" : mismatch,
                data: {
                    element: node.rawName,
                    expected: expected,
                    source: from?.name,
                },

                fix: function (fixer) { return (fixer.replaceText(comment, `<!-- ${expected} -->`)); },
            });
        } else if (policy?.suffix && !comment.value
            .trim()
            .endsWith(policy.suffix)) {
            context.report({
                loc: comment.loc,
                messageId: "commentSuffix",
                data: {
                    element: node.rawName,
                    suffix: policy.suffix,
                },
            });
        }

        return;
    }

    if (policy?.suffix && !expected) {
        context.report({
            loc: node.startTag.loc,
            messageId: "commentSuffix",
            data: {
                element: node.rawName,
                suffix: policy.suffix,
            },
        });

        return;
    }

    function fixComment(fixer) {
        if (comment) {
            return fixer.replaceText(comment, `<!-- ${expected} -->`);
        }

        const prefix = sourceCode.lines[node.loc.start.line - 1].slice(0, node.loc.start.column);
        const indentation = prefix.match(/^[\t ]*/)[0];
        const newline = sourceCode.text.includes("\r\n") ? "\r\n" : "\n";
        const before = prefix.trim() ? newline + indentation : "";

        return fixer.insertTextBefore(node, `${before}<!-- ${expected} -->${newline}${indentation}`);
    }

    context.report({
        loc: node.startTag.loc,
        messageId: expected ? "commentMissing" : "commentManual",
        data: {
            element: node.rawName,
            expected: expected,
        },
        fix: expected ? fixComment : undefined,
    });
}
