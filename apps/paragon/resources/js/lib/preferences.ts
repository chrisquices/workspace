import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { update } from "@/actions/App/Http/Controllers/PreferenceController";
import type { Preferences } from "@/types/preferences";

export function useUpdatePreferences() {
    const editPreferencesForm = useInertiaHelperForm({
        config: {
            openable: false,
            minimumLoading: false,
        },
        form: {
            preferences: {} as Partial<Preferences>,

            handleSubmit(preferences: Partial<Preferences>): void {
                if (this.processing) return;

                if (!Object.keys(preferences).length) {
                    return;
                }

                this.preferences = Object.assign({}, preferences);

                this.clearErrors();
                this.transform(function (data) {
                    return Object.assign({}, data.preferences);
                });
                this.submit();
            },

            submit(): void {
                this.put(update.url(), {
                    only: ["preferences"],
                    preserveState: true,
                    preserveScroll: true,
                    showProgress: false,

                    onError: function (errors) {
                        toastFirstValidationError(errors);
                    },
                });
            },
        },
    });

    return editPreferencesForm;
}
