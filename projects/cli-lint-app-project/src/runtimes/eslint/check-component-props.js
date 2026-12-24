import { getVueAttributeBindings } from "#eslint/get-vue-attribute-bindings.js";
import { unknownTemplateValue } from "#eslint/get-static-template-value.js";
import { statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname } from "node:path";

const libraryRequire = createRequire(import.meta.url);
const projects = new Map();
const sources = new WeakMap();

const kebab = function (name) {
    return (name
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .toLowerCase());
};

function stamp(path) {
    const stat = statSync(path, {
        throwIfNoEntry: false,
    });

    return stat ? `${stat.mtimeMs}:${stat.size}` : "";
}

function readProject(configFile) {
    const cached = projects.get(configFile);

    if (cached && [...cached.files].every(function ([path, version]) { return (stamp(path) === version); })) {
        return cached;
    }

    const ts = libraryRequire("typescript");
    const vue = libraryRequire("@vue/language-core");
    const { proxyCreateProgram } = libraryRequire("@volar/typescript");
    const configFiles = new Set();
    const configHost = {
        useCaseSensitiveFileNames: ts.sys.useCaseSensitiveFileNames,
        getCurrentDirectory: ts.sys.getCurrentDirectory,
        fileExists: ts.sys.fileExists,
        directoryExists: ts.sys.directoryExists,
        getDirectories: ts.sys.getDirectories,
        readDirectory: ts.sys.readDirectory,
        realpath: ts.sys.realpath,

        readFile(path) {
            configFiles.add(path);

            return ts.sys.readFile(path);
        },

        onUnRecoverableConfigFileDiagnostic(error) {
            throw new Error(`Cannot read component prop sources: ${ts.flattenDiagnosticMessageText(error.messageText, " ")}`);
        },
    };
    const vueConfig = vue.createParsedCommandLine(ts, configHost, configFile);
    const extensions = vue
        .getAllExtensions(vueConfig.vueOptions)
        .map(function (extension) {
            return (({
                extension: extension,
                isMixedContent: true,
                scriptKind: ts.ScriptKind.Deferred,
            }));
        });
    const config = ts.getParsedCommandLineOfConfigFile(configFile, {}, configHost, undefined, undefined, extensions);

    if (!config) {
        throw new Error("Unable to load " + configFile);
    }

    if (config.errors.length) {
        throw new Error(`Cannot read component prop sources: ${ts.flattenDiagnosticMessageText(config.errors[0].messageText, " ")}`);
    }

    const options = Object.assign({}, config.options);

    options.noEmit = true;
    options.paths = Object.fromEntries(Object.entries(options.paths ?? {}));
    const bundled = ["vue", "reka-ui", "reka-ui/date", "@vueuse/core", "@internationalized/date", "@lucide/vue", "vaul-vue", "vue-input-otp", "@inertiajs/vue3"];

    for (const name of bundled) {
        const { resolvedModule } = ts.resolveModuleName(name, import.meta.filename, {
            moduleResolution: ts.ModuleResolutionKind.Bundler,
        }, ts.sys);

        if (!resolvedModule) {
            throw new Error("Cannot resolve bundled component dependency " + name);
        }

        options.paths[name] = [resolvedModule.resolvedFileName];
    }

    options.allowNonTsExtensions = true;
    vueConfig.vueOptions.skipTemplateCodegen = true;

    // Use Vue's public component type, so defaults, runtime props, and imported types agree with vue-tsc.
    const createProgram = proxyCreateProgram(
        ts,
        ts.createProgram,
        function () {
            return ([
                vue.createVueLanguagePlugin(ts, options, vueConfig.vueOptions, function (id) { return (id); }),
            ]);
        },
    );
    const program = createProgram({
        rootNames: config.fileNames,
        options: options,
        host: ts.createCompilerHost(options),
    });
    const checker = program.getTypeChecker();
    const components = new Map();

    for (const path of config.fileNames.filter(function (file) { return (file.endsWith(".vue")); })) {
        const name = basename(path, ".vue");

        components.set(name, components.has(name) ? null : path);
    }

    const watched = new Set([
        ...configFiles,
        ...program
            .getSourceFiles()
            .map(function (file) { return (file.fileName); }),
    ]);

    for (const path of config.fileNames) watched.add(dirname(path));

    const project = {
        ts: ts,
        program: program,
        checker: checker,
        components: components,
        props: new Map(),
        files: new Map([...watched].map(function (path) { return ([path, stamp(path)]); })),
    };

    projects.set(configFile, project);

    return project;
}

function readProps(project, name) {
    if (project.props.has(name)) {
        return project.props.get(name);
    }

    const path = project.components.get(name);

    if (path === null) {
        throw new Error("Multiple component sources named " + name + ".");
    }

    if (!path) return undefined;

    const { ts, program, checker } = project;
    const source = program.getSourceFile(path);
    const unresolved = program
        .getSemanticDiagnostics(source)
        .find(function (diagnostic) { return ([2307, 2305].includes(diagnostic.code)); });

    if (unresolved) {
        throw new Error(`Cannot resolve prop source ${path}: ${ts.flattenDiagnosticMessageText(unresolved.messageText, " ")}`);
    }

    const component = checker
        .getExportsOfModule(checker.getSymbolAtLocation(source))
        .find(function (symbol) { return (symbol.name === "default"); });
    const type = component && checker.getTypeOfSymbolAtLocation(component, source);
    const instance = type
        ?.getConstructSignatures()[0]
        ?.getReturnType();
    const propsSymbol = instance?.getProperty("$props");
    const parameter = type
        ?.getCallSignatures()[0]
        ?.getParameters()[0];
    const propsDeclaration = propsSymbol ?? parameter;
    const propsType = propsDeclaration ? checker.getTypeOfSymbolAtLocation(propsDeclaration, source) : undefined;

    if (!propsType || propsType.flags & ts.TypeFlags.Any) {
        throw new Error(`Cannot resolve props for <${name}> from ${path}.`);
    }

    const props = new Map();

    for (const prop of checker.getPropertiesOfType(propsType)) {

        // Vue supplies these fallthrough attributes and event handlers separately from component props.
        if (["class", "style", "key", "ref", "ref_for", "ref_key"].includes(prop.name) || /^on[A-Z]/.test(prop.name)) {
            continue;
        }

        const propType = checker.getTypeOfSymbolAtLocation(prop, source);
        const parts = propType.isUnion() ? propType.types : [propType];
        const expected = parts
            .filter(function (part) { return (!(prop.flags & ts.SymbolFlags.Optional) || !(part.flags & ts.TypeFlags.Undefined)); })
            .map(function (part) { return (checker.typeToString(part)); });

        if (expected.includes("true") && expected.includes("false")) {
            expected.splice(expected.indexOf("true"), 1);
            expected.splice(expected.indexOf("false"), 1);
            expected.push("boolean");
        }

        props.set(prop.name, {
            type: propType,
            required: !(prop.flags & ts.SymbolFlags.Optional),
            boolean: parts.some(function (part) { return (part.flags & ts.TypeFlags.BooleanLike); }),
            expected: expected
                .join(" | ")
                .slice(0, 200),
        });
    }

    project.props.set(name, props);

    return props;
}

function accepts(project, type, value) {
    const { ts, checker } = project;

    if (value === unknownTemplateValue || type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) {
        return true;
    }

    if (type.flags & ts.TypeFlags.TypeParameter) {
        const constraint = checker.getBaseConstraintOfType(type);

        return !constraint || constraint === type || accepts(project, constraint, value);
    }

    if (type.isUnion()) {
        return type.types.some(function (part) { return (accepts(project, part, value)); });
    }

    if (type.isIntersection()) {
        return type.types.every(function (part) { return (accepts(project, part, value)); });
    }

    if (Array.isArray(value)) {
        if (checker.isTupleType(type)) {
            const elements = checker.getTypeArguments(type);
            const flags = type.target.elementFlags;

            if (value.length < type.target.minLength) {
                return false;
            }

            const rest = flags.findIndex(function (flag) { return (flag & ts.ElementFlags.Variable); });

            if (rest < 0) {
                return value.length <= elements.length && value.every(function (item, index) { return (accepts(project, elements[index], item)); });
            }

            if (flags[rest] & ts.ElementFlags.Variadic) {
                return true;
            }

            const tail = elements.length - rest - 1;

            return value.every(function (item, index) {
                if (index < rest) {
                    return accepts(project, elements[index], item);
                }

                const elementIndex = index >= value.length - tail ? elements.length - (value.length - index) : rest;

                return accepts(project, elements[elementIndex], item);
            });
        }

        if (checker.isArrayType(type)) {
            const elementType = checker.getIndexTypeOfType(type, ts.IndexKind.Number);

            return !elementType || value.every(function (element) { return (accepts(project, elementType, element)); });
        }

        if (!(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.NonPrimitive))) {
            return false;
        }
    }

    if (value !== null && typeof value === "object") {
        if (type.flags & ts.TypeFlags.NonPrimitive) {
            return true;
        }

        if (!(type.flags & ts.TypeFlags.Object) || checker.isArrayType(type) || checker.isTupleType(type)
            || type.getCallSignatures().length || type.getConstructSignatures().length) {
            return false;
        }

        const declared = checker.getPropertiesOfType(type);

        for (const prop of declared) {
            if (!Object.hasOwn(value, prop.name)) {
                if (!(prop.flags & ts.SymbolFlags.Optional)) {
                    return false;
                }
            } else if (!accepts(project, checker.getTypeOfSymbolAtLocation(prop, prop.valueDeclaration ?? prop.declarations?.[0]), value[prop.name])) {
                return false;
            }
        }

        const stringIndex = checker.getIndexTypeOfType(type, ts.IndexKind.String);
        const numberIndex = checker.getIndexTypeOfType(type, ts.IndexKind.Number);

        return Object
            .entries(value)
            .every(function ([name, item]) {
                const index = stringIndex ?? (String(Number(name)) === name ? numberIndex : undefined);

                return !index || declared.some(function (prop) { return (prop.name === name); }) || accepts(project, index, item);
            });
    }

    let actual;

    if (value === null) {
        actual = checker.getNullType();
    } else if (value === undefined) {
        actual = checker.getUndefinedType();
    } else if (typeof value === "string") {
        actual = checker.getStringLiteralType(value);
    } else if (typeof value === "number") {
        actual = checker.getNumberLiteralType(value);
    } else if (typeof value === "boolean") {
        actual = value ? checker.getTrueType() : checker.getFalseType();
    } else if (typeof value === "bigint") {
        actual = checker.getBigIntLiteralType({
            negative: value < 0n,
            base10Value: (value < 0n ? -value : value).toString(),
        });
    }

    return !actual || checker.isTypeAssignableTo(actual, type);
}

export function checkComponentProps(context, instance) {
    const sourceCode = context.sourceCode;
    const bindings = getVueAttributeBindings(sourceCode, instance.node);

    if (!bindings) return;

    let project = sources.get(sourceCode);
    let props;

    try {

        if (!project) {
            const configFile = context.settings.workspace.componentTsconfig;

            if (!configFile) {
                throw new Error("No component tsconfig.json found.");
            }

            project = readProject(configFile);

            sources.set(sourceCode, project);
        }

        props = readProps(project, instance.entry.name);
    } catch (error) {
        context.report({
            node: instance.node.startTag,
            messageId: "propCheckIncomplete",
            data: {
                element: instance.entry.name,
                reason: error.message,
            },
        });

        return;
    }

    if (!props) return;

    const { attributes, uncertain } = bindings;

    for (const [name, prop] of props) {
        const attribute = attributes.get(name);

        if (!attribute) {
            if (prop.required && !uncertain) {
                context.report({
                    loc: instance.node.startTag.loc,
                    messageId: "propMissing",
                    data: {
                        element: instance.node.rawName,
                        prop: kebab(name),
                    },
                });
            }

            continue;
        }

        let value = attribute.value;

        if (prop.boolean && (value === "" || value === name || value === kebab(name))) {
            value = true;
        }

        if (accepts(project, prop.type, value)) continue;

        context.report({
            node: attribute.node,
            messageId: "propValue",
            data: {
                element: instance.node.rawName,
                prop: kebab(name),
                expected: prop.expected,
                actual: (JSON.stringify(
                    value,
                    function (_, item) {
                        if (item === unknownTemplateValue) {
                            return "(dynamic)";
                        }

                        return typeof item === "bigint" ? `${item}n` : item;
                    },
                ) ?? String(value)).slice(0, 160),
            },
        });
    }
}
