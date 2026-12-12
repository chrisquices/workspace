import { computed, shallowRef } from "vue";
import { router } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import type { ListingFilters } from "@/types/space";
import { queryParams } from "@/wayfinder";

export function useSpaceListing(current: () => ListingFilters) {
    const pending = shallowRef<ListingFilters | null>(null);
    const filters = computed(() => pending.value ?? current());

    function apply(changes: Partial<ListingFilters>): void {
        const requested = {
            sortBy: changes.sortBy ?? filters.value.sortBy,
            sortDirection: changes.sortDirection ?? filters.value.sortDirection,
            types: changes.types ?? filters.value.types,
        };

        pending.value = requested;
        const query = queryParams({
            mergeQuery: requested,
        });

        router.get(window.location.pathname + query, {}, {
            only: ["items", "filters"],
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onError: toastFirstValidationError,

            onFinish: function () {
                if (pending.value === requested) pending.value = null;
            },
        });
    }

    return { filters, apply };
}
