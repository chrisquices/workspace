// @description Order Vue template attributes using the approved list; ask the developer about unknown attributes.
// This list is both the approved vocabulary and the order for Vue template
// opening tags, including native elements and components. Each ordinary name
// approves its static and shorthand-bound forms, with static first: class, :class.
// These stay separate attributes within one list position. Other directives,
// longhand bindings, modifiers, and casing require their exact authored keys.
// Only the developer authorizes additions and positions. Agents must stop and
// ask on unknown keys; never expand this list or suppress a report themselves.
// Missing attributes are skipped, never inserted. Unknown keys prevent reordering.
// Runtime keys/spread contents are not inferred from an approved directive key.

import { isLineDirective } from "#eslint/is-line-directive.js";
import { isProjectActionComponent } from "#eslint/get-imported-vue-component-roots.js";

const attributeOrder = [

    // Vue structure
    "v-for",
    "v-if",
    "v-else-if",
    "v-else",
    "v-show",
    "v-once",
    "v-memo",
    "v-slot",
    "ref",
    null,
    "key",

    // Element identity
    "as",
    "as-child",
    "is",
    "element",
    "to",
    "id",
    "uid",
    "type",
    "types",
    "name",
    "for",
    "form",
    "xmlns",

    // Navigation and media
    "href",
    "preserve-state",
    "breadcrumbs",
    "src",
    "source",
    "sources",
    "poster",
    "thumbnail-url",
    "profile-image-url",
    "banner-image-url",
    "preload",
    "player-id",
    "alt",
    "view-transition",
    "prefetch",
    "cache-tags",
    "autoplay",
    "play-on-hover",
    "decoding",

    // Appearance
    "variant",
    "variant-on-hover",
    "color",
    "size",
    "item-size",
    "width",
    "height",
    "view-box",
    "viewBox",
    "preserveAspectRatio",
    "x",
    "x2",
    "y",
    "y2",
    "rx",
    "fill",
    "opacity",
    "offset",
    "stop-color",
    "stop-opacity",
    "transform",
    "visibility",
    "fit",
    "ratio",
    "gap",
    "spacing",
    "rows",
    "colspan",
    "side",
    "align",
    "orientation",
    "direction",
    "view-mode",
    "grid",
    "columns",
    "position",
    "class",
    "content-class",
    "overlay-class",
    "icon",
    "icon-class",
    "style",

    // Transitions
    "appear",
    "mode",
    "tag",
    "enter-active-class",
    "enter-from-class",
    "enter-to-class",
    "leave-active-class",
    "leave-from-class",
    "leave-to-class",

    // Value
    "v-model",
    "v-model:checked",
    "v-model:date-range",
    "v-model:user-id",
    "v-model:open",
    "v-model:collapsed-sections",
    "v-model:expanded-ids",
    "v-model:selected-node-id",
    "v-model:view-mode",
    "v-model:grid-size",
    "v-model:table-size",
    "v-model:sort-by",
    "v-model:types",
    "model-value",
    "default-value",
    "value",
    "options",
    "data",
    "v-bind",
    "generation",
    "generations",
    "usages",
    "users",
    "credit-spend",
    "provider-cost",
    "profit",
    "view",
    "items",
    "sections",
    "entries",
    "tags",
    "count",
    "index",
    "set-element",
    "item-key",
    "item-count",
    "visible-previews",
    "show-item-count",
    "show-actions",
    "nodes",
    "folders",
    "space",
    "spaces",
    "collection",
    "collections",
    "collection-uid",
    "selected-space",
    "selected-collection",
    "default-expanded-ids",
    "selected-id",
    "selected-uuid",
    "selected-node-id",
    "space-uid",
    "selected-folder",
    "selected-file",
    "selected-files",
    "hovered-folder-uid",
    "move-folder-uid",
    "selected-count",
    "selection-summary",
    "summary",
    "focused-uid",
    "animated-uid",
    "file",
    "file-name",
    "folder-name",
    "files",
    "artist",
    "search",
    "url",
    "clipboard",
    "clipboard-count",
    "recently-copied-or-moved-item-uids",
    "metadata",
    "label",
    "heading",
    "description",
    "placeholder",
    "v-text",
    "v-html",

    // Behavior and state
    "state",
    "config",
    "single-family",
    "shortcut",
    "shortcuts",
    "mac",
    "has-collection",
    "has-collections",
    "tooltip",
    "before-controls-target",
    "after-controls-target",
    "status",
    "virtualizer",
    "force-mount",
    "thumb-attrs",
    "initial-focus",
    "collapsible",
    "open",
    "cover",
    "animated",
    "dismissible",
    "show-close-button",
    "interactive",
    "activation-mode",
    "selected",
    "is-active",
    "is-filtered",
    "highlighted",
    "sortable",
    "sorted",
    "sort-by",
    "sort-direction",
    "truncate",
    "optimize",
    "start-at-edge",
    "required",
    "min",
    "minlength",
    "max",
    "maxlength",
    "step",
    "accept",
    "multiple",
    "webkitdirectory",
    "drag",
    "draggable",
    "drop-target",
    "autofocus",
    "autocomplete",
    "inputmode",
    "passwordrules",
    "hidden",
    "visible",
    "inert",
    "loading",
    "processing",
    "processing-delete",
    "processing-retry",
    "processing-delete-file",
    "processing-delete-files",
    "processing-purge-file",
    "processing-purge-files",
    "processing-rename",
    "processing-restore",
    "clipboard-processing",
    "moving",
    "error",
    "on-error",
    "errors",
    "disabled",
    "upload-blocked",
    "can-upload",
    "can-copy",
    "can-paste",
    "can-move",
    "upload-disabled",
    "readonly",

    // Metadata
    "data-test",
    "data-slot",
    "data-block-hotkeys",
    "data-variant",
    "data-size",
    "data-loading",
    "data-state",
    "data-invalid",
    "data-library-index",
    "data-library-item",
    "data-library-file",
    "data-library-folder",
    "data-library-folder-tree",
    "data-space-index",
    "data-item-index",
    "data-item-uid",
    "data-space-item",
    "data-space-file",
    "data-space-folder",
    "data-space-folder-tree",
    "data-space-collection",
    "data-demo-padding",
    "data-audio-controls-bar",
    "data-file-viewer-keyboard",

    // Accessibility and descriptions
    "role",
    "tabindex",
    "title",

    "aria-label",
    "aria-labelledby",
    "aria-describedby",
    "aria-description",
    "aria-controls",
    "aria-expanded",
    "aria-haspopup",
    "aria-pressed",
    "aria-invalid",
    "aria-current",
    "aria-disabled",
    "aria-busy",
    "aria-hidden",
    "aria-keyshortcuts",
    "aria-valuemin",
    "aria-valuemax",
    "aria-valuenow",

    // Events
    "@click",
    "@click.passive",
    "@click.capture",
    "@click.exact",
    "@click.self.exact",
    "@click.self",
    "@click.stop",
    "@click.prevent",
    "@click.stop.prevent",
    "@click.stop.exact",
    "@click.prevent.exact",
    "@click.ctrl.exact",
    "@click.shift.exact",
    "@click.shift.exact.stop",
    "@click.alt.exact",
    "@click.meta.exact",
    "@click.meta.exact.stop",

    "@dblclick",
    "@dblclick.exact",
    "@dblclick.stop",
    "@contextmenu",
    "@contextmenu.capture",
    "@contextmenu.stop",
    "@activate",
    "@open",
    "@open-file-picker",
    "@open-file-viewer",
    "@open-collection",
    "@open-folder",
    "@settings",
    "@space-settings",
    "@close",
    "@exit",
    "@preview",
    "@toggle",
    "@toggle-all",
    "@select",
    "@trigger",
    "@[control.event]",
    "@select.prevent",
    "@select-all",
    "@select-range",
    "@clear",
    "@clear-focus",
    "@sort",
    "@change",
    "@update:model-value",
    "@update:open",
    "@update:state",
    "@submit",
    "@submit.prevent",
    "@new-folder",
    "@new-collection",
    "@copy",
    "@move",
    "@move-to-trash",
    "@move-selection-to-trash",
    "@paste",
    "@upload",
    "@upload-files",
    "@upload-folder",
    "@files-added",
    "@cancel",
    "@retry",
    "@load",
    "@vue:mounted",
    "@error",
    "@animation-error",
    "@before-enter",
    "@after-enter",
    "@after-leave",
    "@open-auto-focus",
    "@close-auto-focus",
    "@close-auto-focus.prevent",
    "@focus",
    "@blur",
    "@focusin",
    "@focusout",
    "@hover",
    "@hover-end",
    "@keydown",
    "@keydown.left.self.exact.prevent",
    "@keydown.right.self.exact.prevent",
    "@keydown.up.self.exact.prevent",
    "@keydown.down.self.exact.prevent",
    "@keydown.enter",
    "@keydown.enter.prevent",
    "@keydown.enter.self",
    "@keydown.enter.self.exact",
    "@keydown.esc.prevent",
    "@keydown.esc.exact.stop.prevent",
    "@keydown.space",
    "@keydown.space.self.exact",
    "@keydown.space.prevent",
    "@keydown.space.self.prevent.stop",
    "@keyup",

    "@pointerdown",
    "@pointerdown.self",
    "@pointerdown.shift.exact",
    "@pointerdown.meta.exact",
    "@pointerdown.stop",
    "@pointerdown.capture",
    "@pointermove",
    "@pointermove.capture",
    "@pointerup",
    "@pointerup.capture.left.exact",
    "@pointerenter",
    "@pointerleave",
    "@pointerover",
    "@pointerout",
    "@pointercancel",
    "@pointercancel.capture",
    "@background-click",
    "@dragstart.prevent",
    "@mousedown",
    "@mousedown.shift.exact.prevent",
    "@mouseup",
    "@mouseenter",
    "@mouseleave",
    "@touchstart",
    "@touchend",
    "@touchcancel",
    "item",
    "targets",
    "selected-uids",
    "is-trash",
    "@rename",
    "@rename-collection",
    "@edit-collection-icon",
    "@rename-folder",
    "@generate-tags",
    "@save-hash",
    "@download",
    "@download-zip",
    "@delete",
    "@delete-collection",
    "@delete-folder",
    "@delete-file",
    "@delete-files",
    "@delete-permanently",
    "@delete-selection-permanently",
    "@restore",
    "@empty-trash",
    "@purge",
    "@purge-file",
    "@purge-files",
];



function attributeRank(attribute, name, ranks) {
    if (attribute.directive && attribute.key.name.name === "slot"
        && attribute.key.argument?.type === "VIdentifier" && !attribute.key.modifiers.length) {
        return ranks.get(null) * 2;
    }

    const direct = ranks.get(name);

    if (direct !== undefined) return direct * 2;

    if (!attribute.directive || attribute.key.name.name !== "bind"
        || attribute.key.modifiers.length || attribute.key.argument?.type !== "VIdentifier"
        || !name.startsWith(":")) {
        return undefined;
    }

    const base = name.slice(1);

    if (!/^[A-Za-z_][\w.:-]*$/u.test(base) || base.startsWith("v-")) {
        return undefined;
    }

    const rank = ranks.get(base);

    return rank === undefined ? undefined : rank * 2 + 1;
}

// Only attributes whose relative order reverses need a safety decision.
// Binding expressions, including calls, are reorderable by project convention:
// rendering must not depend on attribute evaluation order. Retain protections
// for competing runtime keys, spreads, dynamic names, and unknown directives.
const runtimeKey = function (name) {
    return (name
        .replaceAll("-", "")
        .toLowerCase());
};

function attributeEffects(attribute) {
    if (!attribute.directive) {
        return {
            keys: [runtimeKey(attribute.key.name)],
        };
    }

    const directive = attribute.key.name.name;

    if (["if", "else-if", "else", "for", "once", "memo", "slot"].includes(directive)) {
        return {
            keys: [`directive:${directive}`],
        };
    }

    const argument = attribute.key.argument;

    if (argument && argument.type !== "VIdentifier") {
        return {
            reason: "its dynamic argument can target an unknown runtime key",
        };
    }

    const name = argument?.name;

    if (directive === "bind") {
        if (!name) {
            return {
                reason: "its spread binding can override unknown runtime keys",
            };
        }

        if (attribute.key.modifiers.some(function (modifier) { return (!["camel", "prop", "attr"].includes(modifier.name)); })) {
            return {
                reason: "its binding modifier has unrecognized runtime behavior",
            };
        }

        return {
            keys: [runtimeKey(name)],
        };
    }

    if (directive === "on") {
        if (!name) {
            return {
                reason: "its listener map can contain competing event handlers",
            };
        }

        // All variants of an event compete, including different modifiers.
        return {
            keys: [runtimeKey(`on${name}`)],
        };
    }

    if (directive === "model") {
        const prop = name ?? "modelValue";

        return {
            keys: [prop, `onUpdate:${prop}`, name ? `${name}Modifiers` : "modelModifiers", "value", "checked"].map(runtimeKey),
        };
    }

    if (directive === "text" || directive === "html") {
        return {
            keys: ["textcontent", "innerhtml"],
        };
    }

    return {
        reason: "its directive has unrecognized runtime ordering behavior",
    };
}

function crossingReason(left, right, leftName, rightName) {
    if (left.reason) {
        return `Cannot move "${leftName}" across "${rightName}" because ${left.reason}.`;
    }

    if (right.reason) {
        return `Cannot move "${rightName}" across "${leftName}" because ${right.reason}.`;
    }

    if (left.keys.some(function (key) { return (right.keys.includes(key)); })) {
        return `Swapping "${leftName}" and "${rightName}" would reverse competing attribute values or same-event handlers.`;
    }

    return "";
}

export default {
    meta: {
        type: "suggestion",
        description: "Order Vue template attributes using the approved list; ask the developer about unknown attributes.",
        schema: [],
        fixable: "code",
        messages: {
            unknown: "Unapproved attribute \"{{attribute}}\" on <{{element}}>. It has no entry in app.vue.attributes.require-approved-order.p2.js. Agents: stop and ask the developer how to proceed and where it belongs in the order. Do not add support, rename, remove, or suppress this attribute without explicit developer approval.",
            order: "Order the existing attributes on <{{element}}> as: {{order}}. Move \"{{expected}}\" before \"{{actual}}\". Autofix moves whole attributes while preserving their values and bindings; rendering expressions must not depend on attribute evaluation order.",
            manual: "Order the existing attributes on <{{element}}> as: {{order}}. Move \"{{expected}}\" before \"{{actual}}\". Autofix blocked: {{reason}} Correct manually while preserving binding precedence, listener order, comments, and behavior.",
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;
        const template = sourceCode.ast.templateBody;

        if (!template || !services.defineTemplateBodyVisitor || !services.getTemplateBodyTokenStore) {
            return {};
        }

        const tokenStore = services.getTemplateBodyTokenStore();
        const directives = tokenStore
            .getTokens(template, {
                includeComments: true,
            })
            .filter(isLineDirective);
        const ranks = new Map(attributeOrder.map(function (name, index) { return ([name, index]); }));

        for (const [name, after] of Object.entries(context.settings.projectAttributes ?? {})) {
            ranks.set(name, ranks.get(after) + 0.5);
        }

        const actionOrder = context.settings.projectActionAttributeOrder;
        const actionRanks = new Map(ranks);

        if (actionOrder) {
            const positions = actionOrder
                .map(function (name) { return (ranks.get(name)); })
                .sort(function (a, b) { return (a - b); });

            actionOrder.forEach(function (name, index) { return (actionRanks.set(name, positions[index])); });
        }

        return services.defineTemplateBodyVisitor({
            VStartTag(node) {
                const attributes = node.attributes;
                const names = attributes.map(function (attribute) { return (sourceCode.getText(attribute.key)); });
                const order = actionOrder && isProjectActionComponent(context, node.parent) ? actionRanks : ranks;
                const ranked = attributes.map(function (attribute, index) {
                    return (({
                        attribute: attribute,
                        name: names[index],
                        rank: attributeRank(attribute, names[index], order),
                    }));
                });
                let unknown = false;

                for (const [index, name] of names.entries()) {
                    if (ranked[index].rank !== undefined) {
                        continue;
                    }

                    unknown = true;

                    context.report({
                        node: attributes[index].key,
                        messageId: "unknown",
                        data: {
                            attribute: name,
                            element: node.parent.rawName,
                        },
                    });
                }

                if (unknown) return;

                const sorted = [...ranked].sort(function (left, right) { return (left.rank - right.rank); });
                const firstMismatch = attributes.findIndex(function (attribute, index) { return (attribute !== sorted[index].attribute); });

                if (firstMismatch === -1) return;

                const effects = attributes.map(attributeEffects);
                const positions = new Map(sorted.map(function (entry, index) { return ([entry.attribute, index]); }));
                let reason = "";

                for (let index = 0; index < attributes.length && !reason; index++) {
                    for (let next = index + 1; next < attributes.length && !reason; next++) {
                        if (positions.get(attributes[index]) > positions.get(attributes[next])) {
                            reason = crossingReason(effects[index], effects[next], names[index], names[next]);
                        }
                    }
                }

                if (!reason) {
                    const gap = attributes.findIndex(function (attribute, index) {
                        return (index > 0
                            && !/^\s*$/u.test(sourceCode.text.slice(attributes[index - 1].range[1], attribute.range[0])));
                    });

                    if (gap !== -1) {
                        reason = `Non-whitespace content between "${names[gap - 1]}" and "${names[gap]}" must remain attached to its target.`;
                    }
                }

                if (!reason) {
                    const comment = directives.find(function (entry) {
                        return (entry.loc.start.line <= node.loc.end.line
                            && entry.loc.end.line + 1 >= node.loc.start.line);
                    });

                    if (comment) {
                        reason = `A line-sensitive directive comment at line ${comment.loc.start.line} could change targets.`;
                    }
                }

                context.report({
                    node: attributes[firstMismatch].key,
                    messageId: reason ? "manual" : "order",
                    data: {
                        element: node.parent.rawName,
                        order: sorted
                            .map(function (entry) { return (entry.name); })
                            .join(" → "),
                        expected: sorted[firstMismatch].name,
                        actual: names[firstMismatch],
                        reason: reason,
                    },

                    fix(fixer) {
                        if (reason) return null;

                        return attributes.flatMap(function (attribute, index) {
                            return (attribute === sorted[index].attribute
                                ? []
                                : [fixer.replaceText(attribute, sourceCode.getText(sorted[index].attribute))]);
                        });
                    },
                });
            },
        });
    },
};
