import { usePage } from '@inertiajs/vue3';
import { useSessionStorage } from '@vueuse/core';
import { computed, watch } from 'vue';

export function useModuleNavigation() {
    const page = usePage();
    const lastVisited = useSessionStorage<Record<string, string>>(
        'escode:module-navigation',
        {},
    );
    const activeModule = computed(
        () => page.url.split(/[?#]/)[0].split('/')[1] || 'home',
    );

    watch(
        () => page.url,
        (url) => {
            lastVisited.value[activeModule.value] = url;
        },
        { immediate: true },
    );

    function moduleUrl(
        module: string,
        fallback: string = `/${module}`,
    ): string {
        return lastVisited.value[module] ?? fallback;
    }

    return { activeModule, moduleUrl };
}
