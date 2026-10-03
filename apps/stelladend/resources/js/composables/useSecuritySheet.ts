import { ref, shallowRef } from 'vue';

export type SecuritySheetSecurity = {
    ticker: string;
    name: string;
    logoUrl?: string;
};

const isOpen = ref(false);
const isLoading = ref(false);
const security = shallowRef<SecuritySheetSecurity | null>(null);
const error = ref<string | null>(null);

async function openSecuritySheet(securityUid: string): Promise<void> {
    isOpen.value = true;
    isLoading.value = true;
    security.value = null;
    error.value = null;

    try {
        const response = await fetch(`/securities/${encodeURIComponent(securityUid)}/sheet`);

        if (!response.ok) {
            error.value = 'Failed to load security details.';

            return;
        }

        security.value = await response.json();
    } catch {
        error.value = 'Failed to load security details.';
    } finally {
        isLoading.value = false;
    }
}

function closeSecuritySheet(): void {
    isOpen.value = false;
    isLoading.value = false;
    security.value = null;
    error.value = null;
}

export function useSecuritySheet() {
    return {
        isOpen,
        isLoading,
        security,
        error,
        openSecuritySheet,
        closeSecuritySheet
    };
}
