export default {
  meta: {
    type: 'layout',
    docs: { description: 'Require every import declaration to occupy one line, regardless of length.' },
    fixable: 'code',
    schema: [],
    messages: {
      layout: 'Write this entire import declaration on one line, regardless of length. Move line comments or multiline comments above the import.',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode;

    function check(node) {
      if (node.loc.start.line === node.loc.end.line) return;

      const parts = sourceCode.getTokens(node, {includeComments: true});
      const safe = parts.every((token) => token.type !== 'Line'
        && !/[\r\n\u2028\u2029]/u.test(sourceCode.getText(token)));

      context.report({
        node,
        messageId: 'layout',
        fix: safe ? (fixer) => {
          // Remove trailing commas when collapsing named imports or import attributes.
          const kept = parts.filter((token, index) => token.type !== 'Punctuator' || token.value !== ',' || parts[index + 1]?.value !== '}');
          let text = '';
          for (let index = 0; index < kept.length; index++) {
            const token = kept[index];
            if (index) {
              const previous = kept[index - 1];
              let gap = sourceCode.text.slice(previous.range[1], token.range[0]);
              if (/[\r\n\u2028\u2029]/u.test(gap) || gap.includes(',')) {
                if (!/^[\s,]*$/u.test(gap)) return null;
                const tight = ['(', '.'].includes(previous.value) || [')', '.', ',', ';'].includes(token.value);
                gap = tight ? '' : ' ';
              }
              text += gap;
            }
            text += sourceCode.getText(token);
          }
          return fixer.replaceText(node, text);
        } : undefined,
      });
    }

    return { ImportDeclaration: check, TSImportEqualsDeclaration: check };
  },
};
