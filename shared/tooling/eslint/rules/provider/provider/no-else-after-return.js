// Reuse ESLint's control-flow analysis while keeping this rule report-only.
export function createNoElseAfterReturnRule(baseRule) {
    const {fixable, ...meta} = baseRule.meta;

    return {
        meta,
        create(context) {
            const reportOnlyContext = Object.create(context, {
                report: {
                    value(descriptor) {
                        const {fix, ...report} = descriptor;
                        context.report(report);
                    },
                },
            });
            return baseRule.create(reportOnlyContext);
        },
    };
}
