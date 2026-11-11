// Named script regions own the bindings declared inside them. References from
// another region may target only public regions or bindings outside all regions.
// The innermost matched region owns nested declarations and references; region
// identity comes from its location, not its title. Use resolved scope references
// to handle shadowing, destructuring, closures, reads, writes, and type references.
// #PUBLIC is a case-sensitive title token controlled exclusively by the developer.
// Agents must never add it, including as a way to resolve this rule's reports.
// This is static binding isolation, not runtime data-flow or property tracking.

import { codeRegionMessages, createCodeRegionVisitor } from '#eslint/rules/shared/code-regions.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Ban references from a Vue script domain region to bindings in another private region. Permit bindings outside regions and targets explicitly marked #PUBLIC by the developer.' },
        schema: [],
        messages: {
            ...codeRegionMessages,
            isolation: 'Region "{{source}}" cannot reference "{{name}}" owned by private region "{{target}}". Keep this operation with its owning domain or remove the dependency, preserving behavior and initialization order. Bindings outside regions and developer-designated public regions are accessible. Agents must never add #PUBLIC to resolve this violation; only the developer decides public visibility.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const document = sourceCode.parserServices.getDocumentFragment?.();
        if (!document) return {};

        const scripts = document.children.filter((node) => node.type === 'VElement' && node.rawName === 'script');
        const markers = new Map(scripts.map((script) => [script, []]));
        const visitor = createCodeRegionVisitor(context, (regions) => {
            for (const script of scripts) {
                markers.get(script).push(...regions.filter((region) => script.startTag.range[1] <= region.comment.range[0]
                    && region.comment.range[1] <= (script.endTag?.range[0] ?? script.range[1])));
            }
        });

        return {
            ...visitor,
            'Program:exit'(program) {
                visitor['Program:exit']?.(program);
                const domains = [];
                for (const script of scripts) {
                    const stack = [];
                    for (const marker of markers.get(script)) {
                        if (marker.isOpening) {
                            stack.push(marker);
                            continue;
                        }

                        const opening = stack.pop();
                        if (!opening?.standalone || !opening.banner || !marker.standalone) continue;
                        const title = opening.banner[1];
                        domains.push({
                            start: opening.comment.range[1],
                            end: marker.comment.range[0],
                            title: title,
                            public: /(?:^|\s)#PUBLIC(?=\s|$)/u.test(title),
                        });
                    }
                }

                // Narrowest interval wins, so a public parent does not silently
                // expose a private nested domain. Identical titles stay distinct.
                domains.sort((left, right) => (left.end - left.start) - (right.end - right.start));
                function owner(node) {
                    return domains.find((domain) => domain.start <= node.range[0] && node.range[1] <= domain.end);
                }

                const owners = new Map();
                const reported = new Set();
                for (const scope of sourceCode.scopeManager.scopes) {
                    for (const reference of scope.references) {
                        const identifier = reference.identifier;
                        const variable = reference.resolved;
                        const source = owner(identifier);
                        if (!source || !variable || reported.has(identifier)) continue;

                        if (!owners.has(variable)) {
                            owners.set(variable, [...new Set(variable.identifiers.map(owner).filter(Boolean))]);
                        }

                        const target = owners.get(variable).find((domain) => domain !== source && !domain.public);
                        if (!target) continue;
                        reported.add(identifier);
                        context.report({
                            node: identifier,
                            messageId: 'isolation',
                            data: { source: source.title, target: target.title, name: identifier.name },
                        });
                    }
                }
            },
        };
    },
};
