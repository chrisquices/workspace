import { onBeforeUnmount, onDeactivated, onMounted, reactive, watch } from "vue";
import { createChatgptAutomation } from "@services/chatgpt-automation-service";

export function useChatgptAutomation(getTab, getSettings) {
    const state = reactive({
        isProcessing: false,
        status: "Idle",
        error: "",
    });

    const automation = createChatgptAutomation({
        getSettings: getSettings,

        onChange: function (nextState) { return (Object.assign(state, nextState)); },
    });

    function syncPanelVisibility() {
        if (document.visibilityState !== "visible") {
            automation.stop();
        }
    }

    function stopWhenClosed(info) {
        if (info.windowId === getTab()?.windowId) {
            automation.stop();
        }
    }

    // A run belongs to the visible panel and the conversation where Start was clicked.
    watch([function () { return (getTab()?.id); }, function () { return (getTab()?.url?.split(/[?#]/)[0]); }], function () { return (automation.stop()); });
    onDeactivated(automation.stop);
    onMounted(function () {
        document.addEventListener("visibilitychange", syncPanelVisibility);
        window.addEventListener("pagehide", automation.stop);
        globalThis.chrome?.sidePanel?.onClosed?.addListener(stopWhenClosed);
    });
    onBeforeUnmount(function () {
        automation.stop();
        document.removeEventListener("visibilitychange", syncPanelVisibility);
        window.removeEventListener("pagehide", automation.stop);
        globalThis.chrome?.sidePanel?.onClosed?.removeListener(stopWhenClosed);
    });

    return {
        state: state,

        start: function () {
            if (document.visibilityState === "visible") {
                void automation.start(getTab());
            }
        },

        stop: automation.stop,
    };
}
