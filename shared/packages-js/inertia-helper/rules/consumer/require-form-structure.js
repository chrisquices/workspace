import { unwrapExpression, factoryName, consumingDeclarator, formProperty, formConfig, formDefinition } from '../shared/inertia-helper.js';

function hasMultilineBody(sourceCode, node, end) {
  if (!node || node.range[0] >= end) return false;
  if (['BlockStatement', 'ClassBody', 'StaticBlock', 'TSTypeLiteral', 'TSInterfaceBody', 'TSModuleBlock'].includes(node.type)
    && node.loc.start.line !== node.loc.end.line) return true;
  return (sourceCode.visitorKeys[node.type] ?? []).some((key) => {
    const children = Array.isArray(node[key]) ? node[key] : [node[key]];
    return children.some((child) => hasMultilineBody(sourceCode, child, end));
  });
}

export default {
  meta: {
    type: 'layout',
    docs: { description: 'Use one object with config followed by form, with config on one line and form fields on separate lines.' },
    fixable: 'code',
    schema: [],
    messages: {
      arguments: 'Pass exactly one inline object with config followed by form. Both properties must be explicit inline objects; preserve their values and behavior.',
      structure: 'Write useInertiaHelperForm({ on the declaration line, config on the next single line, then form with its fields and methods on separate lines. Close form on its own line and end the call with }); on the next line.',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode;
    const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';
    const indentation = (node) => sourceCode.lines[node.loc.start.line - 1].match(/^[\t ]*/u)[0];

    return {
      CallExpression(node) {
        if (factoryName(sourceCode, node.callee) !== 'useInertiaHelperForm') return;
        const argument = unwrapExpression(node.arguments[0]);
        const configProperty = formProperty(node, 'config');
        const definitionProperty = formProperty(node, 'form');
        const options = formConfig(node);
        const definition = formDefinition(sourceCode, node);
        if (argument?.type !== 'ObjectExpression' || argument.properties.length !== 2
          || argument.properties[0] !== configProperty || argument.properties[1] !== definitionProperty
          || configProperty.computed || definitionProperty.computed
          || options?.type !== 'ObjectExpression' || definition?.type !== 'ObjectExpression') {
          context.report({node, messageId: 'arguments'});
          return;
        }
        // Preserve asserted expressions; the shape is checked, but only direct literals are autofixed.
        if (node.arguments[0] !== argument || configProperty.value !== options || definitionProperty.value !== definition) return;

        const declarator = consumingDeclarator(node);
        const declaration = declarator?.parent;
        const start = declarator ? declaration.declarations[0] === declarator ? declaration : declarator : node;
        const open = sourceCode.getTokenAfter(node.typeArguments ?? node.typeParameters ?? node.callee);
        const close = sourceCode.getLastToken(node);
        const argumentOpen = sourceCode.getFirstToken(argument);
        const argumentClose = sourceCode.getLastToken(argument);
        const separator = sourceCode.getTokenAfter(options);
        const definitionOpen = sourceCode.getFirstToken(definition);
        const definitionClose = sourceCode.getLastToken(definition);
        if (open?.value !== '(' || close.value !== ')' || separator?.value !== ',') {
          context.report({node, messageId: 'structure'});
          return;
        }

        const base = indentation(start);
        let unit;
        for (const property of definition.properties) {
          const statement = property.value?.body?.body?.[0];
          if (statement?.loc.start.line > property.loc.start.line) {
            const parentIndent = indentation(property);
            const childIndent = indentation(statement);
            if (childIndent.startsWith(parentIndent) && childIndent.length > parentIndent.length) {
              unit = childIndent.slice(parentIndent.length);
              break;
            }
          }
        }
        const firstOwnLine = definition.properties.find((property) => property.loc.start.line > definitionOpen.loc.start.line
          && !sourceCode.lines[property.loc.start.line - 1].slice(0, property.loc.start.column).trim());
        if (!unit && firstOwnLine) {
          const objectIndent = indentation(definition);
          const propertyIndent = indentation(firstOwnLine);
          if (propertyIndent.startsWith(objectIndent) && propertyIndent.length > objectIndent.length) unit = propertyIndent.slice(objectIndent.length);
        }
        unit ??= base.includes('\t') ? '\t' : '  ';
        const argumentIndent = base + unit;
        const bodyIndent = argumentIndent + unit;
        const edits = [];
        let safe = true;
        let violation = false;

        function replace(range, text, whitespaceOnly = true) {
          const original = sourceCode.text.slice(...range);
          if (original === text) return;
          violation = true;
          if (whitespaceOnly && !/^\s*$/u.test(original)) {
            safe = false;
            return;
          }
          edits.push({range, text});
        }

        const prefix = sourceCode.getTokens(start, {includeComments: true}).filter((token) => token.range[1] <= open.range[1]);
        if (start.loc.start.line !== open.loc.end.line) {
          violation = true;
          if (hasMultilineBody(sourceCode, start, open.range[0])
            || prefix.some((token) => token.type === 'Line' || token.loc.start.line !== token.loc.end.line)) safe = false;
          for (let index = 1; index < prefix.length; index++) {
            const range = [prefix[index - 1].range[1], prefix[index].range[0]];
            if (/[\r\n\u2028\u2029]/u.test(sourceCode.text.slice(...range))) replace(range, ' ');
          }
        }
        replace([(node.typeArguments ?? node.typeParameters ?? node.callee).range[1], open.range[0]], '');
        replace([open.range[1], argumentOpen.range[0]], '');
        replace([argumentOpen.range[1], configProperty.range[0]], newline + argumentIndent);
        for (const property of [configProperty, definitionProperty]) {
          const colon = sourceCode.getTokenAfter(property.key);
          if (colon.value !== ':') { safe = false; continue; }
          replace([property.key.range[1], colon.range[0]], '');
          replace([colon.range[1], property.value.range[0]], ' ');
        }

        if (options.loc.start.line !== options.loc.end.line) {
          violation = true;
          const parts = sourceCode.getTokens(options, {includeComments: true});
          if (hasMultilineBody(sourceCode, options, options.range[1])
            || parts.some((token) => token.type === 'Line' || token.loc.start.line !== token.loc.end.line)) {
            safe = false;
          } else {
            for (let index = 1; index < parts.length; index++) {
              const range = [parts[index - 1].range[1], parts[index].range[0]];
              if (/[\r\n\u2028\u2029]/u.test(sourceCode.text.slice(...range))) {
                replace(range, [',', ':', ')', ']'].includes(parts[index].value) || ['(', '['].includes(parts[index - 1].value) ? '' : ' ');
              }
            }
          }
        }
        replace([options.range[1], separator.range[0]], '');
        replace([separator.range[1], definitionProperty.range[0]], newline + argumentIndent);

        function separate(left, right, indent) {
          const range = [left.range[1], right.range[0]];
          const gap = sourceCode.text.slice(...range);
          replace(range, /[\r\n]/u.test(gap) ? gap.replace(/[\t ]*$/u, indent) : newline + indent);
        }
        const first = sourceCode.getTokenAfter(definitionOpen, {includeComments: true});
        if (first !== definitionClose) separate(definitionOpen, first, bodyIndent);
        for (const property of definition.properties) separate(sourceCode.getTokenBefore(property, {includeComments: true}), sourceCode.getFirstToken(property), bodyIndent);
        separate(sourceCode.getTokenBefore(definitionClose, {includeComments: true}), definitionClose, argumentIndent);

        const tail = sourceCode.getTokenBefore(argumentClose, {includeComments: true});
        separate(tail, argumentClose, base);
        replace([argumentClose.range[1], close.range[0]], '');
        const next = sourceCode.getTokenAfter(close);
        if (next?.value === ';') replace([close.range[1], next.range[0]], '');

        // Shift code indentation uniformly, preserving multiline literals and comment contents.
        const oldBodyIndent = firstOwnLine ? indentation(firstOwnLine) : undefined;
        if (oldBodyIndent !== undefined && oldBodyIndent !== bodyIndent) {
          const protectedLines = new Set();
          for (const token of sourceCode.getTokens(definition, {includeComments: true})) {
            for (let line = token.loc.start.line + 1; line <= token.loc.end.line; line++) protectedLines.add(line);
          }
          for (let line = definitionOpen.loc.end.line + 1; line < definitionClose.loc.start.line; line++) {
            const text = sourceCode.lines[line - 1];
            if (protectedLines.has(line) || !text.trim() || !text.startsWith(oldBodyIndent)) continue;
            const offset = sourceCode.getIndexFromLoc({line, column: 0});
            const range = [offset, offset + oldBodyIndent.length];
            if (edits.some((edit) => edit.range[0] <= range[1] && edit.range[1] >= range[0])) continue;
            replace(range, bodyIndent);
          }
        }
        if (!violation) return;
        const unique = [...new Map(edits.map((edit) => [edit.range.join(':'), edit])).values()];
        context.report({node, messageId: 'structure', fix: safe ? (fixer) => unique.map(({range, text}) => fixer.replaceTextRange(range, text)) : undefined});
      },
    };
  },
};
