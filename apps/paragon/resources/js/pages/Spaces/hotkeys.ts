const itemActions = "select-all-items copy-items delete-items paste-items move-items-here";

export const blockedHotkeys = {
    overlay: `open-parent-folder open-focused-item ${itemActions} focus-item-search`,
    search: `${itemActions} clear-item-selection`,
};
