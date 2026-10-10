import { readonly, shallowRef } from "vue";

type AlertOptions = { title: string; description?: string };
type AlertType = "success" | "error" | "warning" | "info";
type GlobalAlert = AlertOptions & { type: AlertType; dismiss(): void };

const current = shallowRef<GlobalAlert | null>(null);
export const currentGlobalAlert = readonly(current);

function show(type: AlertType, options: AlertOptions): () => void {
  const alert: GlobalAlert = {
    ...options,
    type,
    dismiss() {
      if (current.value === alert) current.value = null;
    },
  };
  current.value = alert;

  return alert.dismiss;
}

export const globalAlert = {
  success(options: AlertOptions) {
    return show("success", options);
  },
  error(options: AlertOptions) {
    return show("error", options);
  },
  warning(options: AlertOptions) {
    return show("warning", options);
  },
  info(options: AlertOptions) {
    return show("info", options);
  },
};
