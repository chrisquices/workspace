import { isPropsDeclarator } from '../../helpers/script-props.js';

// Parse each Vue script block independently, keeping malformed markers recognizable.
const getCodeFoldingRegions = (sourceCode) => {
  const documentFragment = sourceCode.parserServices.getDocumentFragment?.();
  if (!documentFragment) return [];

  const comments = sourceCode.getAllComments();
  const scripts = documentFragment.children.filter(
    (node) => node.type === 'VElement' && node.rawName === 'script',
  );

  return scripts.map((script) => {
    const issues = [];
    const start = script.startTag.range[1];
    const end = script.endTag?.range[0] ?? script.range[1];
    const stack = [];
    const regions = [];

    for (const comment of comments) {
      if (comment.type !== 'Line' || comment.range[0] < start || comment.range[1] > end) {
        continue;
      }

      const text = sourceCode.getText(comment);
      const line = sourceCode.lines[comment.loc.start.line - 1];

      if (/^\/\/\s*region\b/.test(text)) {
        // Recognize a malformed marker but never guess its title or repair its prefix.
        stack.push(comment);

        if (!/^[\t ]*\/\/ region --- (\S(?:.*\S)?) (-+)$/.test(line)) {
          issues.push({ loc: comment.loc, messageId: 'format' });
          continue;
        }

        const length = Array.from(line).length;
        const trailingDashes = line.match(/-+$/)[0].length;

        if (length !== 140) {
          issues.push({
            loc: comment.loc,
            messageId: 'length',
            data: { length },
            fix: length < 140
              ? (fixer) => fixer.insertTextAfterRange(comment.range, '-'.repeat(140 - length))
              : length - 140 < trailingDashes
                ? (fixer) => fixer.removeRange([comment.range[1] - (length - 140), comment.range[1]])
                : undefined,
          });
        }

        continue;
      }

      if (/^\/\/\s*endregion\b/.test(text)) {
        if (!/^[\t ]*\/\/ endregion$/.test(line)) {
          issues.push({ loc: comment.loc, messageId: 'endFormat' });
        }

        const opening = stack.pop();

        if (opening) {
          regions.push([opening.range[1], comment.range[0]]);
        } else {
          issues.push({ loc: comment.loc, messageId: 'unmatchedEnd' });
        }
      }
    }

    for (const opening of stack) {
      issues.push({ loc: opening.loc, messageId: 'unclosed' });
    }

    return { start, end, regions, issues };
  });
};

export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'require script code inside valid paired code-folding regions with 140-character opening banners, except imports and const props' },
    fixable: 'code',
    schema: [],
    messages: {
      format: 'Use a standalone // region --- Title --- banner with trailing dashes. Malformed banners must be corrected manually.',
      length: 'Region banner must contain exactly 140 characters, including indentation; found {{ length }}.',
      endFormat: 'Use a standalone // endregion comment.',
      unmatchedEnd: 'This endregion has no matching region in this script block.',
      unclosed: 'Close this region with // endregion in the same script block.',
      outside: 'Wrap this entire statement in a named region: // region --- Meaningful Name --- followed by the code and // endregion in the same script block. Pad only the banner\'s trailing dashes to 140 characters total, including indentation. Only imports and const props = defineProps(...) (including withDefaults) may remain outside regions.',
    },
  },

  create(context) {
    return {
      Program(program) {
        for (const { start, end, regions, issues } of getCodeFoldingRegions(context.sourceCode)) {
          for (const issue of issues) context.report(issue);

          for (const statement of program.body) {
            if (statement.range[0] < start || statement.range[1] > end
              || ['ImportDeclaration', 'TSImportEqualsDeclaration'].includes(statement.type)
              || (statement.type === 'VariableDeclaration' && statement.kind === 'const'
                && statement.declarations.every(isPropsDeclarator))) {
              continue;
            }

            // The complete statement, including its nested code, must fit inside a region.
            const enclosed = regions.some(([regionStart, regionEnd]) => (
              regionStart <= statement.range[0] && regionEnd >= statement.range[1]
            ));

            if (!enclosed) context.report({ node: statement, messageId: 'outside' });
          }
        }
      },
    };
  },
};
