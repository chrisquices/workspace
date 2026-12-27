import { getInstagramPostCode } from "@services/instagram-service.js";

const carouselSelector = "div:has(> [role=\"presentation\"] ul > li):has(> button:is([aria-label=\"Go back\"], [aria-label=\"Next\"]))";
const editingSelector = "input, textarea, select, [role=\"textbox\"], [role=\"slider\"], video";

function isVisible(element) {
    return element.checkVisibility({
        visibilityProperty: true,
    });
}

export function navigatePostCarousel(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
        return;
    }

    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
    }

    if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest(editingSelector))) {
        return;
    }

    const dialog = [...document.querySelectorAll("[role=\"dialog\"], [aria-modal=\"true\"], dialog[open]")].findLast(isVisible);

    if (!getInstagramPostCode(location.href) && !dialog?.querySelector("article")) {
        return;
    }

    const scope = dialog ?? document.querySelector("main, [role=\"main\"]");
    const carousel = [...(scope?.querySelectorAll(carouselSelector) ?? [])].find(isVisible);

    if (!carousel) return;

    // Keep the arrow within this post even at the first or last slide.
    event.preventDefault();
    event.stopImmediatePropagation();

    const label = event.key === "ArrowLeft" ? "Go back" : "Next";
    const button = carousel.querySelector(`:scope > button[aria-label="${label}"]:enabled`);

    if (button && isVisible(button)) button.click();
}
