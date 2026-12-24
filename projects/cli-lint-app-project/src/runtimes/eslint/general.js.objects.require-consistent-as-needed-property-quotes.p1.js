// @description Omit redundant object key quotes; single-quote every static key when any key needs quotes.
const { H: isNumericLiteral, q: isStringLiteral, y: ES3_KEYWORDS } = await import(new URL("./utils.js", import.meta.resolve("@stylistic/eslint-plugin")));

import { tokenize } from "espree";

export default {
    meta: {
        type: "layout",
        description: "Omit redundant object key quotes; single-quote every static key when any key needs quotes.",
        schema: [],
        fixable: "code",
        messages: {
            singleQuotedKeys: "Single-quote this object key because another key in the same object requires quotes.",
            requireQuotesDueToReservedWord: "Properties should be quoted as '{{property}}' is a reserved word." + " Correct this violation while preserving comments, binding scope, and behavior.",
            inconsistentlyQuotedProperty: "Inconsistently quoted property '{{key}}' found." + " Correct this violation while preserving comments, binding scope, and behavior.",
            unnecessarilyQuotedProperty: "Unnecessarily quoted property '{{property}}' found." + " Correct this violation while preserving comments, binding scope, and behavior.",
            unquotedReservedProperty: "Unquoted reserved word '{{property}}' used as key." + " Correct this violation while preserving comments, binding scope, and behavior.",
            unquotedNumericProperty: "Unquoted number literal '{{property}}' used as key." + " Correct this violation while preserving comments, binding scope, and behavior.",
            unquotedPropertyFound: "Unquoted property '{{property}}' found." + " Correct this violation while preserving comments, binding scope, and behavior.",
            redundantQuoting: "Properties shouldn't be quoted as all quotes are redundant." + " Correct this violation while preserving comments, binding scope, and behavior.",
        },
    },

    create(context) {
        const ruleOptions = ["consistent-as-needed"];
        const [MODE, options = {}] = ruleOptions;
        const sourceForFixes = context.sourceCode;
        const commentsForFixes = [...sourceForFixes.getAllComments(), ...(sourceForFixes.parserServices.getDocumentFragment?.()?.comments ?? [])];

        function safeFix(target, change) {
            if (typeof change !== "function") return null;

            return function (fixer) {

                const result = change(fixer);

                if (!result) return null;

                const edits = result.range ? [result] : [...result];

                for (const edit of edits) {
                    const before = sourceForFixes.text.slice(...edit.range);

                    for (const comment of commentsForFixes) {
                        if (edit.range[0] < comment.range[1] && edit.range[1] > comment.range[0]
                            && !edit.text.includes(sourceForFixes.getText(comment))) {
                            return null;
                        }

                        if (/eslint-(?:disable|enable)-(?:next-line|line)\b|@ts-(?:ignore|expect-error)\b/u.test(comment.value)
                            && /[\r\n]/u.test(before + edit.text)) {
                            const first = sourceForFixes.getLocFromIndex(edit.range[0]).line;
                            const last = sourceForFixes.getLocFromIndex(edit.range[1]).line;

                            if (first <= comment.loc.end.line + 1 && last >= comment.loc.start.line - 1) {
                                return null;
                            }
                        }
                    }
                }

                return edits;
            };
        }

        const { keywords: KEYWORDS = false, unnecessary: CHECK_UNNECESSARY = true, numbers: NUMBERS = false } = options;
        const sourceCode = context.sourceCode;

        function isKeyword(tokenStr) {
            return ES3_KEYWORDS.includes(tokenStr);
        }

        function areQuotesRedundant(rawKey, tokens, skipNumberLiterals = false) {
            return tokens.length === 1 && tokens[0].start === 0 && tokens[0].end === rawKey.length && ([
                "Identifier",
                "Keyword",
                "Null",
                "Boolean",
            ].includes(tokens[0].type) || (tokens[0].type === "Numeric" && !skipNumberLiterals && String(+tokens[0].value) === tokens[0].value));
        }

        function getUnquotedKey(key) {
            return key.type === "Identifier" ? key.name : key.value;
        }

        function getQuotedKey(key) {
            if (isStringLiteral(key)) {
                return sourceCode.getText(key);
            }

            return `"${key.type === "Identifier" ? key.name : key.value}"`;
        }

        function checkUnnecessaryQuotes(node) {
            if (node.type === "Property" && (node.method || node.computed || node.shorthand)) {
                return;
            }

            if (node.type !== "ImportAttribute" && node.computed) {
                return;
            }

            const key = node.type === "TSEnumMember" ? node.id : node.key;

            if (key.type === "Literal" && typeof key.value === "string") {
                let tokens;

                try {
                    tokens = tokenize(key.value);
                } catch {
                    return;
                }
                if (tokens.length !== 1) return;

                if (isKeyword(tokens[0].value) && KEYWORDS) {
                    return;
                }

                if (CHECK_UNNECESSARY && areQuotesRedundant(key.value, tokens, NUMBERS)) {
                    context.report({
                        node: node,
                        data: {
                            property: key.value,
                        },
                        fix: safeFix(node, function (fixer) { return (fixer.replaceText(key, getUnquotedKey(key))); }),
                        messageId: "unnecessarilyQuotedProperty",
                    });
                }
            } else if (KEYWORDS && key.type === "Identifier" && isKeyword(key.name)) {
                context.report({
                    node: node,
                    data: {
                        property: key.name,
                    },
                    fix: safeFix(node, function (fixer) { return (fixer.replaceText(key, getQuotedKey(key))); }),
                    messageId: "unquotedReservedProperty",
                });
            } else if (NUMBERS && isNumericLiteral(key)) {
                context.report({
                    node: node,
                    data: {
                        property: key.value,
                    },
                    fix: safeFix(node, function (fixer) { return (fixer.replaceText(key, getQuotedKey(key))); }),
                    messageId: "unquotedNumericProperty",
                });
            }
        }

        function checkOmittedQuotes(node) {
            if (node.type === "Property" && (node.method || node.computed || node.shorthand)) {
                return;
            }

            if (node.type !== "ImportAttribute" && node.computed) {
                return;
            }

            const key = node.type === "TSEnumMember" ? node.id : node.key;

            if (key.type === "Literal" && typeof key.value === "string") {
                return;
            }

            context.report({
                node: node,
                data: {
                    property: key.name || key.value,
                },
                fix: safeFix(node, function (fixer) { return (fixer.replaceText(key, getQuotedKey(key))); }),
                messageId: "unquotedPropertyFound",
            });
        }

        function propertyKey(property) {
            return property.type === "TSEnumMember" ? property.id : property.key;
        }

        function checkConsistencyForObject(properties, checkQuotesRedundancy) {
            checkConsistency(properties.filter(function (property) { return (property.type !== "SpreadElement" && propertyKey(property) && !property.method && !property.computed && !property.shorthand); }), checkQuotesRedundancy);
        }

        function checkImportAttributes(attributes) {
            if (!attributes) return;

            if (MODE === "consistent") {
                checkConsistency(attributes, false);
            }

            if (MODE === "consistent-as-needed") {
                checkConsistency(attributes, true);
            }
        }

        function checkConsistency(properties, checkQuotesRedundancy) {
            const quotedProps = [];
            const unquotedProps = [];
            let keywordKeyName = null;
            let necessaryQuotes = false;

            properties.forEach(function (property) {
                const key = propertyKey(property);

                if (key.type === "Literal" && typeof key.value === "string") {
                    quotedProps.push(property);

                    if (checkQuotesRedundancy) {
                        let tokens;

                        try {
                            tokens = tokenize(key.value);
                        } catch {
                            necessaryQuotes = true;
                            return;
                        }
                        necessaryQuotes = necessaryQuotes || !areQuotesRedundant(key.value, tokens) || (KEYWORDS && isKeyword(tokens[0].value));
                    }
                } else if (KEYWORDS && checkQuotesRedundancy && key.type === "Identifier" && isKeyword(key.name)) {
                    unquotedProps.push(property);

                    necessaryQuotes = true;
                    keywordKeyName = key.name;
                } else {
                    unquotedProps.push(property);
                }
            });

            if (checkQuotesRedundancy && quotedProps.length && !necessaryQuotes) {
                quotedProps.forEach(function (property) {
                    const key = propertyKey(property);

                    context.report({
                        node: property,
                        fix: safeFix(property, function (fixer) { return (fixer.replaceText(key, getUnquotedKey(key))); }),
                        messageId: "redundantQuoting",
                    });
                });
            } else if (unquotedProps.length && keywordKeyName) {
                unquotedProps.forEach(function (property) {
                    const key = propertyKey(property);

                    context.report({
                        node: property,
                        data: {
                            property: keywordKeyName,
                        },
                        fix: safeFix(property, function (fixer) { return (fixer.replaceText(key, getQuotedKey(key))); }),
                        messageId: "requireQuotesDueToReservedWord",
                    });
                });
            } else if (quotedProps.length && unquotedProps.length) {
                unquotedProps.forEach(function (property) {
                    const key = propertyKey(property);

                    context.report({
                        node: property,
                        data: {
                            key: key.name || key.value,
                        },
                        fix: safeFix(property, function (fixer) { return (fixer.replaceText(key, getQuotedKey(key))); }),
                        messageId: "inconsistentlyQuotedProperty",
                    });
                });
            }
        }

        function canBeBareKey(name) {
            if (/^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u.test(name)) {
                return true;
            }

            // Only strip numeric quotes when the resulting literal has the same property name.
            return /^\d/u.test(name) && String(Number(name)) === name;
        }

        function singleQuotedKey(name) {
            const contents = JSON
                .stringify(name)
                .slice(1, -1)
                .replace(/\\"/gu, "\"")
                .replace(/'/gu, "\\'")
                .replace(/</gu, "\\x3c");

            return "'" + contents + "'";
        }

        function checkObject(node) {
            const properties = node.properties.filter(function (prop) { return (prop.type === "Property" && !prop.computed); });
            const needsQuotes = properties.some(function ({ key }) { return (isStringLiteral(key) && !canBeBareKey(key.value)); });

            for (const prop of properties) {
                const key = prop.key;
                const quoted = isStringLiteral(key);

                if (needsQuotes ? quoted && key.raw.startsWith("'") : !quoted) {
                    continue;
                }

                const name = key.type === "Identifier" ? key.name : String(key.value);
                let replacement = needsQuotes ? singleQuotedKey(name) : name;

                if (prop.shorthand) {

                    // A colon-form __proto__ would set the prototype instead of defining an own property.
                    if (name === "__proto__") {
                        replacement = "[" + replacement + "]";
                    }

                    replacement += ": " + prop.value.name;
                }

                const container = sourceCode
                    .getAncestors(key)
                    .findLast(function (parent) { return (parent.type === "VExpressionContainer"); });

                if (container) {
                    replacement = replacement
                        .replaceAll("&", "&amp;")
                        .replaceAll("}", "&#125;");

                    if (container.parent.type === "VAttribute") {
                        const delimiter = sourceCode.text[container.range[0]];

                        if (delimiter === "\"") {
                            replacement = replacement.replaceAll("\"", "&quot;");
                        } else if (delimiter === "'") {
                            replacement = replacement.replaceAll("'", "&apos;");
                        } else {
                            replacement = replacement.replace(/[\s"'=<>`]/gu, function (char) { return ("&#" + char.codePointAt(0) + ";"); });
                        }
                    }
                }

                context.report({
                    node: key,
                    messageId: needsQuotes ? "singleQuotedKeys" : "redundantQuoting",
                    fix: safeFix(key, function (fixer) { return (fixer.replaceText(key, replacement)); }),
                });
            }
        }

        const scriptVisitor = {
            Property(node) {
                if (MODE === "always" || !MODE) {
                    checkOmittedQuotes(node);
                }

                if (MODE === "as-needed") {
                    checkUnnecessaryQuotes(node);
                }
            },

            ObjectExpression: checkObject,

            ImportAttribute(node) {
                if (MODE === "always" || !MODE) {
                    checkOmittedQuotes(node);
                }

                if (MODE === "as-needed") {
                    checkUnnecessaryQuotes(node);
                }
            },

            ImportDeclaration(node) {
                checkImportAttributes(node.attributes);
            },

            ExportAllDeclaration(node) {
                checkImportAttributes(node.attributes);
            },

            ExportNamedDeclaration(node) {
                checkImportAttributes(node.attributes);
            },

            TSPropertySignature(node) {
                if (MODE === "always" || !MODE) {
                    checkOmittedQuotes(node);
                }

                if (MODE === "as-needed") {
                    checkUnnecessaryQuotes(node);
                }
            },

            TSEnumMember(node) {
                if (MODE === "always" || !MODE) {
                    checkOmittedQuotes(node);
                }

                if (MODE === "as-needed") {
                    checkUnnecessaryQuotes(node);
                }
            },

            TSTypeLiteral(node) {
                if (MODE === "consistent") {
                    checkConsistencyForObject(node.members, false);
                }

                if (MODE === "consistent-as-needed") {
                    checkConsistencyForObject(node.members, true);
                }
            },

            TSInterfaceBody(node) {
                if (MODE === "consistent") {
                    checkConsistencyForObject(node.body, false);
                }

                if (MODE === "consistent-as-needed") {
                    checkConsistencyForObject(node.body, true);
                }
            },

            TSEnumDeclaration(node) {
                const members = node.body?.members || node.members;

                if (MODE === "consistent") {
                    checkConsistencyForObject(members, false);
                }

                if (MODE === "consistent-as-needed") {
                    checkConsistencyForObject(members, true);
                }
            },
        };

        return sourceCode.parserServices.defineTemplateBodyVisitor?.({
            ObjectExpression: checkObject,
        }, scriptVisitor) ?? scriptVisitor;
    },
};
