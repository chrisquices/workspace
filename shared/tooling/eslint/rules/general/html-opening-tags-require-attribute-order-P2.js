// This list is both the approved vocabulary and the order for Vue template
// opening tags, including native elements and components. Each ordinary name
// approves its static and shorthand-bound forms, with static first: class, :class.
// These stay separate attributes within one list position. Other directives,
// longhand bindings, modifiers, and casing require their exact authored keys.
// Only the developer authorizes additions and positions. Agents must stop and
// ask on unknown keys; never expand this list or suppress a report themselves.
// Missing attributes are skipped, never inserted. Unknown keys prevent reordering.
// Runtime keys/spread contents are not inferred from an approved directive key.

import { isLineDirective } from '#eslint/rules/shared/comments.js';

const attributeOrder = [
    // Vue structure
    'v-for',
    'v-if',
    'v-else-if',
    'v-else',
    'v-show',
    'v-once',
    'v-memo',
    'ref',
    '#indicator-icon',
    'key',

    // Element identity
    'as',
    'as-child',
    'is',
    'id',
    'type',
    'name',
    'for',
    'form',

    // Navigation and media
    'href',
    'src',
    'source',
    'player-id',
    'alt',
    'view-transition',
    'prefetch',
    'cache-tags',
    'autoplay',
    'decoding',

    // Appearance
    'variant',
    'size',
    'item-size',
    'width',
    'height',
    'view-box',
    'preserveAspectRatio',
    'side',
    'align',
    'orientation',
    'class',
    'content-class',
    'style',

    // Transitions
    'mode',
    'enter-active-class',
    'enter-from-class',
    'enter-to-class',
    'leave-active-class',
    'leave-from-class',
    'leave-to-class',

    // Value
    'v-model',
    'v-model:open',
    'v-model:expanded-ids',
    'v-model:selected-node-id',
    'model-value',
    'default-value',
    'value',
    'data',
    'nodes',
    'default-expanded-ids',
    'selected-id',
    'file',
    'files',
    'metadata',
    'label',
    'placeholder',
    'v-text',
    'v-html',

    // Behavior and state
    'collapsible',
    'open',
    'dismissible',
    'interactive',
    'activation-mode',
    'selected',
    'sortable',
    'sorted',
    'sort-direction',
    'truncate',
    'optimize',
    'start-at-edge',
    'required',
    'min',
    'minlength',
    'max',
    'maxlength',
    'step',
    'accept',
    'multiple',
    'webkitdirectory',
    'draggable',
    'autofocus',
    'autocomplete',
    'inputmode',
    'passwordrules',
    'hidden',
    'inert',
    'loading',
    'processing',
    'error',
    'errors',
    'disabled',
    'readonly',

    // Metadata
    'data-slot',
    'data-variant',
    'data-size',
    'data-loading',
    'data-state',
    'data-invalid',
    'data-library-index',
    'data-library-item',
    'data-library-file',
    'data-library-folder',
    'data-library-folder-tree',
    'data-demo-padding',

    // Accessibility and descriptions
    'role',
    'tabindex',
    'title',

    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'aria-description',
    'aria-controls',
    'aria-expanded',
    'aria-haspopup',
    'aria-pressed',
    'aria-disabled',
    'aria-busy',
    'aria-hidden',
    'aria-keyshortcuts',

    // Events
    '@click',
    '@click.capture',
    '@click.exact',
    '@click.stop',
    '@click.prevent',
    '@click.stop.prevent',
    '@click.stop.exact',
    '@click.prevent.exact',
    '@click.ctrl.exact',
    '@click.shift.exact',
    '@click.alt.exact',
    '@click.meta.exact',

    '@dblclick',
    '@dblclick.stop',
    '@contextmenu',
    '@contextmenu.capture',
    '@activate',
    '@select',
    '@select.prevent',
    '@change',
    '@update:model-value',
    '@update:open',
    '@update:state',
    '@submit',
    '@submit.prevent',
    '@files-added',
    '@cancel',
    '@retry',
    '@load',
    '@error',
    '@before-enter',
    '@open-auto-focus',
    '@close-auto-focus',
    '@focus',
    '@blur',
    '@focusin',
    '@focusout',
    '@keydown',
    '@keydown.enter',
    '@keydown.space',
    '@keyup',

    '@pointerdown',
    '@pointerdown.capture',
    '@pointerup',
    '@pointerenter',
    '@pointerleave',
    '@pointerover',
    '@pointerout',
    '@pointercancel',
    '@dragstart.prevent',
    '@mousedown',
    '@mouseup',
    '@mouseenter',
    '@mouseleave',
    '@touchstart',
    '@touchend',
    '@touchcancel',
];

const ranks = new Map(attributeOrder.map((name, index) => [name, index]));

function attributeRank(attribute, name) {
    const direct = ranks.get(name);
    if (direct !== undefined) return direct * 2;

    if (!attribute.directive || attribute.key.name.name !== 'bind'
        || attribute.key.modifiers.length || attribute.key.argument?.type !== 'VIdentifier'
        || !name.startsWith(':')) return undefined;

    const base = name.slice(1);
    if (!/^[A-Za-z_][\w.:-]*$/u.test(base) || base.startsWith('v-')) return undefined;
    const rank = ranks.get(base);
    return rank === undefined ? undefined : rank * 2 + 1;
}

// Only attributes whose relative order reverses need a safety decision.
// Structural directives are compiled independently of their textual position
// among props. Ordinary static props can cross dynamic props/events if their
// runtime keys differ. Ordinary reads may cross each other; calls and mutations
// must retain their order relative to other render-time expressions.
const runtimeKey = (name) => name.replaceAll('-', '').toLowerCase();

// Property reads and implicit conversions are treated as side-effect-free by
// convention. Unknown expression kinds remain conservative; function bodies
// do not execute when the function is created.
function hasRenderEffects(expression) {
    if (!expression) return false;

    switch (expression.type) {
        case 'Literal':
        case 'Identifier':
        case 'ThisExpression':
        case 'ArrowFunctionExpression':
        case 'FunctionExpression':
            return false;
        case 'MemberExpression':
            return hasRenderEffects(expression.object)
                || (expression.computed && hasRenderEffects(expression.property));
        case 'ChainExpression':
        case 'ParenthesizedExpression':
        case 'TSAsExpression':
        case 'TSTypeAssertion':
        case 'TSNonNullExpression':
        case 'TSSatisfiesExpression':
        case 'TSInstantiationExpression':
            return hasRenderEffects(expression.expression);
        case 'TemplateLiteral':
            return expression.expressions.some(hasRenderEffects);
        case 'BinaryExpression':
        case 'LogicalExpression':
            return hasRenderEffects(expression.left) || hasRenderEffects(expression.right);
        case 'ConditionalExpression':
            return hasRenderEffects(expression.test)
                || hasRenderEffects(expression.consequent) || hasRenderEffects(expression.alternate);
        case 'UnaryExpression':
            return expression.operator === 'delete' || hasRenderEffects(expression.argument);
        default:
            return true;
    }
}

function isDeferredHandler(expression) {
    if (!expression) return true;

    switch (expression.type) {
        case 'Identifier':
        case 'MemberExpression':
            return false;
        case 'ChainExpression':
        case 'ParenthesizedExpression':
        case 'TSAsExpression':
        case 'TSTypeAssertion':
        case 'TSNonNullExpression':
        case 'TSSatisfiesExpression':
        case 'TSInstantiationExpression':
            return isDeferredHandler(expression.expression);
        default:
            // Vue wraps inline handlers; explicit functions are already deferred.
            return true;
    }
}

function attributeEffects(attribute) {
    if (!attribute.directive) return { keys: [runtimeKey(attribute.key.name)], evaluated: false };

    const directive = attribute.key.name.name;
    if (['if', 'else-if', 'else', 'for', 'once', 'memo', 'slot'].includes(directive)) {
        return { keys: [`directive:${directive}`], evaluated: false };
    }

    const argument = attribute.key.argument;
    if (argument && argument.type !== 'VIdentifier') return null;
    const name = argument?.name;
    const expression = attribute.value?.expression;
    const evaluated = Boolean(expression && expression.type !== 'Literal'
        && !(expression.type === 'TemplateLiteral' && !expression.expressions.length));
    const effects = { evaluated, effectful: hasRenderEffects(expression) };

    if (directive === 'bind') {
        if (!name || attribute.key.modifiers.some((modifier) => !['camel', 'prop', 'attr'].includes(modifier.name))) return null;
        return { keys: [runtimeKey(name)], ...effects };
    }
    if (directive === 'on') {
        if (!name) return null;
        // Treat all variants of an event as competing handlers, even if their
        // option modifiers differ, to preserve listener order.
        return {
            keys: [runtimeKey(`on${name}`)],
            ...(isDeferredHandler(expression) ? { evaluated: false, effectful: false } : effects),
        };
    }
    if (directive === 'model') {
        const prop = name ?? 'modelValue';
        return {
            keys: [prop, `onUpdate:${prop}`, name ? `${name}Modifiers` : 'modelModifiers', 'value', 'checked'].map(runtimeKey),
            ...effects,
        };
    }
    if (directive === 'text' || directive === 'html') {
        return { keys: ['textcontent', 'innerhtml'], ...effects };
    }
    // Spreads, dynamic arguments, and custom runtime directives remain barriers
    // only when another attribute actually crosses them.
    return null;
}

function canCross(left, right) {
    return left !== null && right !== null
        && !left.keys.some((key) => right.keys.includes(key))
        && !(left.evaluated && right.evaluated && (left.effectful || right.effectful));
}

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require one central attribute order on Vue template elements and components, with static before shorthand-bound forms of each approved name. Report unknown keys in full for developer approval.' },
        schema: [],
        fixable: 'code',
        messages: {
            unknown: 'Unapproved attribute "{{attribute}}" on <{{element}}>. It has no entry in html-opening-tags-require-attribute-order-P2.js. Agents: stop and ask the developer how to proceed and where it belongs in the order. Do not add support, rename, remove, or suppress this attribute without explicit developer approval.',
            order: 'Order the existing attributes on <{{element}}> as: {{order}}. Move "{{expected}}" before "{{actual}}". Preserve values, bindings, evaluation order, comments, and behavior; correct manually when no safe autofix is available.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;
        const template = sourceCode.ast.templateBody;
        if (!template || !services.defineTemplateBodyVisitor || !services.getTemplateBodyTokenStore) return {};

        const tokenStore = services.getTemplateBodyTokenStore();
        const directives = tokenStore.getTokens(template, { includeComments: true }).filter(isLineDirective);

        return services.defineTemplateBodyVisitor({
            VStartTag(node) {
                const attributes = node.attributes;
                const names = attributes.map((attribute) => sourceCode.getText(attribute.key));
                const ranked = attributes.map((attribute, index) => ({ attribute, name: names[index], rank: attributeRank(attribute, names[index]) }));
                let unknown = false;
                for (const [index, name] of names.entries()) {
                    if (ranked[index].rank !== undefined) continue;
                    unknown = true;
                    context.report({
                        node: attributes[index].key,
                        messageId: 'unknown',
                        data: { attribute: name, element: node.parent.rawName },
                    });
                }
                if (unknown) return;

                const sorted = [...ranked].sort((left, right) => left.rank - right.rank);
                const firstMismatch = attributes.findIndex((attribute, index) => attribute !== sorted[index].attribute);
                if (firstMismatch === -1) return;

                const effects = attributes.map(attributeEffects);
                const positions = new Map(sorted.map((entry, index) => [entry.attribute, index]));
                const unsafeCrossing = attributes.some((attribute, index) => attributes.slice(index + 1)
                    .some((other, offset) => positions.get(attribute) > positions.get(other)
                        && !canCross(effects[index], effects[index + offset + 1])));
                const safe = !unsafeCrossing
                    && attributes.every((attribute, index) => index === 0
                        || /^\s*$/u.test(sourceCode.text.slice(attributes[index - 1].range[1], attribute.range[0])))
                    && !directives.some((comment) => comment.loc.start.line <= node.loc.end.line
                        && comment.loc.end.line + 1 >= node.loc.start.line);

                context.report({
                    node: attributes[firstMismatch].key,
                    messageId: 'order',
                    data: {
                        element: node.parent.rawName,
                        order: sorted.map((entry) => entry.name).join(' → '),
                        expected: sorted[firstMismatch].name,
                        actual: names[firstMismatch],
                    },
                    fix(fixer) {
                        if (!safe) return null;
                        return attributes.flatMap((attribute, index) => attribute === sorted[index].attribute ? []
                            : [fixer.replaceText(attribute, sourceCode.getText(sorted[index].attribute))]);
                    },
                });
            },
        });
    },
};
