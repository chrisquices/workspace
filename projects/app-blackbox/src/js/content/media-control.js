import { reactive } from "vue";
import DownloadButton from "@components/media/DownloadButton.vue";
import styles from "@css/media-controls.css?inline";
import { mountPageControl } from "@js/content/page-control.js";

let tooltipTarget;

function getDownloadTooltipTarget(buttonRoot) {
    if (tooltipTarget?.isConnected) return tooltipTarget;

    // Keep floating text outside the video player's clipping and inside Blackbox's theme.
    const host = document.createElement("blackbox-download-tooltips");

    Object.assign(host.style, {
        position: "fixed",
        inset: "0 auto auto 0",
        width: "0",
        height: "0",
        pointerEvents: "none",
    });

    const root = host.attachShadow({
        mode: "closed",
    });

    root.adoptedStyleSheets = buttonRoot.adoptedStyleSheets;
    tooltipTarget = document.createElement("div");
    tooltipTarget.dataset.theme = "theia-noir";

    root.append(tooltipTarget);

    function placeTooltipLayer() {
        const container = document.fullscreenElement || document.body;

        if (host.parentElement !== container) {
            container.append(host);
        }
    }

    document.addEventListener("fullscreenchange", placeTooltipLayer);
    placeTooltipLayer();

    return tooltipTarget;
}

export function renderMediaDownloadButton(root, onDownload, label = "Download media · Highest quality") {
    const state = reactive({
        processing: false,
        outcome: "",
        status: label,
    });

    function getTooltipTarget() { return (getDownloadTooltipTarget(root)); }

    const destroy = mountPageControl(root, DownloadButton, {
        state: state,
        onDownload: onDownload,
        getTooltipTarget: getTooltipTarget,
    }, styles);

    return {
        state: state,
        destroy: destroy,
    };
}
