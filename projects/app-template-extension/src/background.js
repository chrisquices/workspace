chrome.sidePanel
    .setPanelBehavior({
        openPanelOnActionClick: true,
    })
    .catch(function (error) {
        console.error("Could not enable the side panel:", error);
    });
