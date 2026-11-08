import { CssSyntaxError, parse } from 'postcss';

export function parseVueStyles(context) {
    const sourceCode = context.sourceCode;
    const document = sourceCode.parserServices.getDocumentFragment?.();
    const styles = [];

    for (const style of document?.children ?? []) {
        if (style.type !== 'VElement' || style.rawName !== 'style' || !style.endTag) {
            continue;
        }

        const language = style.startTag.attributes.find(attribute => !attribute.directive && attribute.key.name === 'lang')?.value?.value;

        if (language && language !== 'css' && language !== 'postcss') {
            continue;
        }

        const contentStart = style.startTag.range[1];
        const content = sourceCode.text.slice(contentStart, style.endTag.range[0]);

        try {
            const root = parse(content, { from: context.filename });
            const offset = contentStart + (root.source.input.hasBOM ? 1 : 0);

            styles.push({ style, root, offset });
        } catch (error) {
            if (!(error instanceof CssSyntaxError)) {
                throw error;
            }

            styles.push({ style, error });
        }
    }

    return styles;
}
