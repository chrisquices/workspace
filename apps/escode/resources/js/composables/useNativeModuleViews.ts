import { router } from '@inertiajs/vue3';
import { useResizeObserver } from '@vueuse/core';
import { onMounted, onUnmounted, ref } from 'vue';
import type { Ref } from 'vue';
import { toast } from 'vue-sonner';
import type { ModuleName, ModuleViewState } from '@/types/modules';

export function useNativeModuleViews(
    viewport: Ref<HTMLElement | undefined>,
    initialUrl: () => string,
    preloadModules: () => ModuleName[],
) {
    const bridge =
        typeof window === 'undefined' ? undefined : window.escodeModules;
    const isNativeShell = Boolean(bridge && !bridge.module);
    const isModuleView = Boolean(bridge?.module);
    const state = ref<ModuleViewState>();
    const error = ref('');
    const cleanup: (() => void)[] = [];

    function report(reason: unknown): void {
        const message =
            reason instanceof Error
                ? reason.message
                : 'Unable to open this module.';
        error.value = message;

        if (isModuleView) toast.error(message);
    }

    async function attach(): Promise<void> {
        if (!isNativeShell || !bridge || !viewport.value) return;

        try {
            state.value = await bridge.attach(
                viewport.value.getBoundingClientRect().top,
                initialUrl(),
                [...preloadModules()],
            );
            error.value = '';
        } catch (reason) {
            report(reason);
        }
    }

    async function openModule(module: ModuleName): Promise<void> {
        if (!bridge) return;

        try {
            const next = await bridge.open(module);

            if (isNativeShell) state.value = next;

            error.value = '';
        } catch (reason) {
            report(reason);
        }
    }

    function leavesModule(url: URL): boolean {
        return (
            Boolean(bridge) &&
            (url.origin !== window.location.origin ||
                url.pathname.split('/')[1] !== (bridge!.module ?? 'desktop'))
        );
    }

    function interceptLink(event: MouseEvent): void {
        if (
            !isModuleView ||
            event.defaultPrevented ||
            !(event.target instanceof Element)
        ) {
            return;
        }

        const link = event.target.closest('a[href]');

        if (
            !(link instanceof HTMLAnchorElement) ||
            link.hasAttribute('download')
        ) {
            return;
        }

        const url = new URL(link.href);

        if (!leavesModule(url)) return;

        event.preventDefault();
        event.stopImmediatePropagation();
        void bridge!.navigate(url.href).catch(report);
    }

    useResizeObserver(viewport, attach);

    onMounted(() => {
        if (!bridge) return;
        if (isNativeShell) {
            cleanup.push(
                bridge.onState((value) => {
                    state.value = value;
                }),
            );
            void attach();
        } else {
            cleanup.push(bridge.onNavigate((url) => router.visit(url)));
        }

        cleanup.push(
            router.on('before', (event) => {
                if (!leavesModule(event.detail.visit.url)) return;

                event.preventDefault();

                if (event.detail.visit.method === 'get') {
                    void bridge
                        .navigate(event.detail.visit.url.href)
                        .catch(report);
                } else {
                    report(
                        new Error(
                            'Open the destination module before submitting its form.',
                        ),
                    );
                }
            }),
        );
        document.addEventListener('click', interceptLink, true);
        cleanup.push(() =>
            document.removeEventListener('click', interceptLink, true),
        );
    });

    onUnmounted(() => cleanup.forEach((dispose) => dispose()));

    return { isNativeShell, isModuleView, state, error, openModule };
}
