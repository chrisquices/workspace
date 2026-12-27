import { reactive } from "vue";
import SelectAllButton from "@components/higgsfield/SelectAllButton.vue";
import styles from "@css/app.css?inline";
import { mountPageControl } from "@js/content/page-control.js";

const toolbarSelector = "[role=\"toolbar\"][aria-label=\"Selection actions\"]";
const checkboxSelector = "[data-masonry-index] [data-feed-selection-checkbox] button[role=\"checkbox\"][aria-checked]";

function isVisible(element) {
    return element.isConnected && !element.closest("[aria-hidden=\"true\"], [inert]")
        && element.checkVisibility({
            visibilityProperty: true,
        });
}

function isToolbarVisible(toolbar) {
    return isVisible(toolbar) && toolbar.checkVisibility({
        opacityProperty: true,
    });
}

async function selectLoadedCards(isActive) {

    // Give Higgsfield time to commit each click before the next one reads selection state.
    function afterClick() { return (new Promise(function (resolve) { return (setTimeout(resolve, 0)); })); }

    for (const checkbox of document.querySelectorAll(checkboxSelector)) {
        if (!isActive()) break;

        const state = checkbox.getAttribute("aria-checked");

        if (state === "true" || checkbox.matches(":disabled") || checkbox.closest("[aria-disabled=\"true\"]") || !isVisible(checkbox)) {
            continue;
        }

        const hitArea = checkbox.parentElement;
        const target = hitArea?.matches("[data-ignore-marquee=\"true\"]") ? hitArea : checkbox;

        target.click();
        await afterClick();

        if (state === "mixed" && isActive() && checkbox.isConnected && checkbox.getAttribute("aria-checked") === "false") {
            target.click();
            await afterClick();
        }
    }
}

export function watchHiggsfieldSelectionToolbar() {
    let host;
    let unmount;
    let frame;

    function removeButton() {
        unmount?.();
        host?.remove();

        unmount = undefined;
        host = undefined;
    }

    function syncToolbar() {
        frame = undefined;
        const toolbar = Array
            .from(document.querySelectorAll(toolbarSelector))
            .find(isToolbarVisible);

        if (toolbar === host?.parentElement) return;

        removeButton();

        if (!toolbar) return;

        const buttonHost = document.createElement("blackbox-select-all");

        buttonHost.dataset.ignoreMarquee = "true";
        const clearButton = toolbar.querySelector("button[title=\"Unselect all\"]");

        toolbar.insertBefore(buttonHost, clearButton?.parentElement?.parentElement === toolbar ? clearButton.parentElement : null);

        host = buttonHost;

        const state = reactive({
            selecting: false,
        });

        async function onSelect(event) {
            if (!event.isTrusted || state.selecting) return;

            state.selecting = true;
            try {
                await selectLoadedCards(function () { return (host === buttonHost && buttonHost.isConnected && isToolbarVisible(toolbar)); });
            } finally {
                state.selecting = false;
            }
        }

        unmount = mountPageControl(buttonHost.attachShadow({
            mode: "closed",
        }), SelectAllButton, {
            state: state,
            onSelect: onSelect,
        }, styles);
    }

    const observer = new MutationObserver(function () {
        frame ??= requestAnimationFrame(syncToolbar);
    });

    observer.observe(document, {
        subtree: true,
        childList: true,
        attributeFilter: ["aria-hidden", "aria-label", "class", "hidden", "inert", "style"],
    });
    syncToolbar();

    return function () {
        observer.disconnect();
        cancelAnimationFrame(frame);
        removeButton();
    };
}
