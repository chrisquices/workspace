import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import type {TestContext} from 'node:test';
import {compileScript, compileTemplate, parse} from '@vue/compiler-sfc';
import ts from 'typescript';
import * as vue from 'vue';
import * as vueRouter from 'vue-router';
import type {Component} from 'vue';
import type {ToastState} from 'workspace-packages/ui-engines/toast';
import * as toastController from '../../../shared/packages/js/ui/src/components/toast/toast.ts';

const {createToastHost} = toastController;
const {createMemoryHistory, createRouter} = vueRouter;
const require = createRequire(import.meta.url);

type TestNode = {
    type: string;
    text: string;
    props: Record<string, unknown>;
    children: TestNode[];
    parent: TestNode | null;
};

function node(type: string, text = ''): TestNode {
    return {type, text, props: {}, children: [], parent: null};
}

function remove(child: TestNode) {
    if (!child.parent) return;
    child.parent.children.splice(child.parent.children.indexOf(child), 1);
    child.parent = null;
}

const renderer = vue.createRenderer<TestNode, TestNode>({
    createElement: type => node(type),
    createText: text => node('#text', text),
    createComment: text => node('#comment', text),
    setText: (target, text) => { target.text = text; },
    setElementText: (target, text) => { target.text = text; target.children = []; },
    parentNode: target => target.parent,
    nextSibling: target => target.parent?.children[target.parent.children.indexOf(target) + 1] ?? null,
    patchProp: (target, key, _previous, value) => { target.props[key] = value; },
    insert(child, parent, anchor = null) {
        remove(child);
        const position = anchor === null ? -1 : parent.children.indexOf(anchor);
        parent.children.splice(position < 0 ? parent.children.length : position, 0, child);
        child.parent = parent;
    },
    remove,
});

// Keep shared controls/layout out of these app integration tests; render the real
// app and shared Toast templates with the installed compiler and custom renderer.
const Wrapper = vue.defineComponent({
    setup(_props, {slots}) {
        return () => vue.h('div', slots.default?.());
    },
});
const Button = vue.defineComponent({
    setup(_props, {slots}) {
        return () => vue.h('button', slots.default?.());
    },
});

function loadComponent(path: string | URL): Component {
    const filename = fileURLToPath(path instanceof URL ? path : new URL(`../resources/js/${path}`, import.meta.url));
    const {descriptor} = parse(readFileSync(filename, 'utf8'), {filename});
    const options = {
        id: filename,
        inlineTemplate: true,
        templateOptions: {compilerOptions: {hoistStatic: false}},
    };
    const source = descriptor.script || descriptor.scriptSetup
        ? compileScript(descriptor, options).content
        : `${compileTemplate({source: descriptor.template!.content, filename, id: filename, compilerOptions: {hoistStatic: false}}).code}\nexport default {render};`;
    const exports = loadModule(source) as {default?: Component};
    assert.ok(exports.default);
    return exports.default;
}

function loadModule(source: string): Record<string, unknown> {
    const compiled = ts.transpileModule(source, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
    });
    const exports: Record<string, unknown> = {};

    function load(specifier: string) {
        if (specifier === 'vue') return vue;
        if (specifier === 'vue-router') return vueRouter;
        if (specifier === 'workspace-packages/ui/toast') return toastPackage;
        if (specifier === '#ui/components/toast/toast') return toastController;
        if (specifier === '#ui/components/toast/Toast.vue') {
            return {default: loadComponent(new URL('../../../shared/packages/js/ui/src/components/toast/Toast.vue', import.meta.url))};
        }
        if (specifier === 'workspace-packages/ui/button') return {Button};
        if (specifier === 'workspace-packages/ui/caption') return {Caption: Wrapper};
        if (specifier === 'workspace-packages/ui/code-block') return {CodeBlock: Wrapper};
        if (specifier === 'workspace-packages/ui/sidebar') {
            return {SidebarProvider: Wrapper, SidebarInset: Wrapper, SidebarTrigger: Wrapper};
        }
        if (specifier === '@/components/Sidebar.vue') return {default: Wrapper};
        if (specifier.startsWith('@/') && specifier.endsWith('.vue')) {
            return {default: loadComponent(specifier.slice(2))};
        }
        if (specifier.endsWith('?url')) return {default: ''};
        return require(specifier);
    }

    new Function('require', 'exports', compiled.outputText)(load, exports);
    return exports;
}

const toastPackage = loadModule(readFileSync(require.resolve('workspace-packages/ui/toast'), 'utf8')) as {
    Toast: Component;
    toast: typeof toastController.toast;
};
const {Toast, toast} = toastPackage;
const ToastPage = loadComponent('pages/engines/Toast.vue');
const App = loadComponent('components/App.vue');

function findAll(root: TestNode, predicate: (element: TestNode) => boolean): TestNode[] {
    return [root, ...root.children.flatMap(child => findAll(child, () => true))].filter(predicate);
}

function content(root: TestNode): string {
    return root.type === '#comment' ? '' : root.text + root.children.map(content).join('');
}

function notifications(root: TestNode) {
    return findAll(root, element => element.props.role === 'alert' || element.props.role === 'status');
}

function message(notification: TestNode) {
    return content(findAll(notification, element => element.type === 'p')[0]);
}

function useClock(t: TestContext) {
    t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 0});
    t.mock.method(globalThis.performance, 'now', () => Date.now());
    return t.mock.timers;
}

function mountHost(t: TestContext) {
    const root = node('root');
    const app = renderer.createApp(Toast);
    app.mount(root);
    let mounted = true;
    function unmount() {
        if (!mounted) return;
        mounted = false;
        app.unmount();
    }
    t.after(unmount);
    return {root, unmount};
}

test('routes all three facade methods to their visible variant and literal message', async t => {
    useClock(t);
    const {root} = mountHost(t);

    toast.error('<img src=x onerror=alert(1)>');
    toast.success('Changes saved.');
    toast.info('New version available.');
    await vue.nextTick();

    assert.deepEqual(notifications(root).map(notification => ({
        variant: notification.props['data-variant'],
        role: notification.props.role,
        message: message(notification),
    })), [
        {variant: 'error', role: 'alert', message: '<img src=x onerror=alert(1)>'},
        {variant: 'success', role: 'status', message: 'Changes saved.'},
        {variant: 'info', role: 'status', message: 'New version available.'},
    ]);
    assert.equal(findAll(root, element => element.type === 'img').length, 0);
});

test('shows calls made before the global host mounts', async t => {
    useClock(t);
    toast.success('Ready before mount.');

    const {root} = mountHost(t);
    await vue.nextTick();

    assert.equal(message(notifications(root)[0]), 'Ready before mount.');
});

test('dismisses through the close control and lets the engine promote waiting messages', async t => {
    useClock(t);
    const {root} = mountHost(t);
    for (const message of ['First', 'Second', 'Third', 'Waiting']) toast.info(message);
    await vue.nextTick();
    assert.deepEqual(notifications(root).map(message), ['First', 'Second', 'Third']);
    const close = findAll(notifications(root)[0], element => element.type === 'button' && content(element) === 'Dismiss notification')[0];

    (close.props.onClick as () => void)();
    await vue.nextTick();

    assert.deepEqual(notifications(root).map(message), ['Second', 'Third', 'Waiting']);
});

test('removes messages after the engine duration without a renderer-owned timer', async t => {
    const clock = useClock(t);
    const {root} = mountHost(t);
    toast.info('Temporary message.');
    clock.tick(4999);
    await vue.nextTick();
    assert.equal(notifications(root).length, 1);

    clock.tick(1);
    await vue.nextTick();

    assert.equal(notifications(root).length, 0);
});

test('releases subscriptions and pending timers when the host is destroyed', t => {
    const clock = useClock(t);
    const clearTimer = t.mock.method(globalThis, 'clearTimeout');
    const snapshots: ToastState[] = [];
    const host = createToastHost(state => snapshots.push(state));
    toast.info('Old host.');

    host.destroy();
    host.destroy();
    clock.tick(5000);
    const fresh: ToastState[] = [];
    const nextHost = createToastHost(state => fresh.push(state));
    t.after(nextHost.destroy);
    const next = toast.info('New host.');

    assert.equal(clearTimer.mock.callCount(), 1);
    assert.equal(snapshots.length, 2);
    assert.equal(fresh.at(-1)?.visible[0].title, 'New host.');
    assert.equal(host.dismiss(next!), false);
    assert.equal(fresh.at(-1)?.visible.length, 1);
});

test('rejects a competing host without disconnecting the current host', t => {
    useClock(t);
    const snapshots: ToastState[] = [];
    const host = createToastHost(state => snapshots.push(state));
    t.after(host.destroy);

    assert.throws(() => createToastHost(() => {}), /toast host/);
    toast.success('Still connected.');

    assert.equal(snapshots.at(-1)?.visible[0].title, 'Still connected.');
});

test('keeps one global host across the Toast page, another page, and the home layout', async t => {
    useClock(t);
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            {path: '/engines/toast', component: ToastPage},
            {path: '/components/button', component: {setup() {
                toast.info('Called from another page setup.');
                return () => vue.h('p', 'Another page');
            }}},
            {path: '/', component: {setup() {
                vue.onMounted(() => toast.success('Called from home onMounted.'));
                return () => vue.h('p', 'Home');
            }}},
        ],
    });
    await router.push('/engines/toast');
    const root = node('root');
    const app = renderer.createApp(App).use(router);
    app.mount(root);
    t.after(() => app.unmount());
    const host = findAll(root, element => element.props['data-slot'] === 'toast-host')[0];
    const success = findAll(root, element => element.type === 'button' && content(element).includes('Show success'))[0];
    (success.props.onClick as () => void)();
    toast.info('Second visible message.');
    toast.info('Third visible message.');

    await router.push('/components/button');
    await router.push('/');
    await vue.nextTick();

    assert.deepEqual(findAll(root, element => element.props['data-slot'] === 'toast-host'), [host]);
    assert.deepEqual(notifications(root).map(message), [
        'Your changes have been saved.',
        'Second visible message.',
        'Third visible message.',
    ]);

    for (let index = 0; index < 2; index++) {
        const close = findAll(notifications(root)[0], element => element.type === 'button' && content(element) === 'Dismiss notification')[0];
        (close.props.onClick as () => void)();
        await vue.nextTick();
    }

    assert.deepEqual(notifications(root).map(message), [
        'Third visible message.',
        'Called from another page setup.',
        'Called from home onMounted.',
    ]);
});

test('creates a fresh usable host after the component unmounts', async t => {
    useClock(t);
    const first = mountHost(t);
    toast.error('Old message.');
    await vue.nextTick();

    first.unmount();
    const second = mountHost(t);
    toast.success('Fresh message.');
    await vue.nextTick();

    assert.equal(notifications(first.root).length, 0);
    assert.deepEqual(notifications(second.root).map(message), ['Fresh message.']);
});
