export function setupKeyboardNavigation(config: {
    onModEnter?: () => void;
    onModBackspaceOrDelete?: () => void;
    onModArrowUp?: (shiftKey: boolean) => void;
    onModArrowDown?: (shiftKey: boolean) => void;

    onArrowUp?: (shiftKey: boolean) => void;
    onArrowDown?: (shiftKey: boolean) => void;
    onArrowLeft?: (shiftKey: boolean) => void;
    onArrowRight?: (shiftKey: boolean) => void;

    onEnter?: () => void;
    onEscape?: () => void;
    onBackspaceOrDelete?: () => void;
    onBackslash?: () => void;

    onSelectAll?: () => void;
    onCopy?: () => void;
    onPaste?: (text: string) => void;
    onUndo?: () => void;
    onSave?: () => void;

    allowInInput?: {
        onSave?: boolean | (() => boolean);
        onEscape?: boolean | (() => boolean);
        onUndo?: boolean | (() => boolean);
        onCopy?: boolean | (() => boolean);
        onPaste?: boolean | (() => boolean);
    };

    allowWhenDialogOpen?: {
        onSave?: boolean | (() => boolean);
        onEscape?: boolean | (() => boolean);
        onUndo?: boolean | (() => boolean);
        onCopy?: boolean | (() => boolean);
        onPaste?: boolean | (() => boolean);
        onModEnter?: boolean | (() => boolean);
        onEnter?: boolean | (() => boolean);
    };
}) {
    function setupKeyboardNavigation(event: KeyboardEvent) {
        const target = event.target as HTMLElement;
        const isDialogOpen = document.querySelector(
            '[data-slot="dialog-content"]',
        );
        const isInInput =
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable;
        const isSearchVisible = document.querySelector('[id="search-input"]');
        const isMod = event.metaKey || event.ctrlKey;

        // Helper to resolve boolean or callback
        const shouldAllowInInput = (
            key: keyof NonNullable<typeof config.allowInInput>,
        ) => {
            const value = config.allowInInput?.[key];

            return typeof value === 'function' ? value() : value;
        };

        const shouldAllowWhenDialogOpen = (
            key: keyof NonNullable<typeof config.allowWhenDialogOpen>,
        ) => {
            const value = config.allowWhenDialogOpen?.[key];

            return typeof value === 'function' ? value() : value;
        };

        // Mod + Enter
        if (isMod && event.key === 'Enter' && config.onModEnter) {
            if (isDialogOpen && !shouldAllowWhenDialogOpen('onModEnter')) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onModEnter();

            return;
        }

        // Mod + Delete/Backspace
        if (
            isMod &&
            (event.key === 'Backspace' || event.key === 'Delete') &&
            config.onModBackspaceOrDelete
        ) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onModBackspaceOrDelete();

            return;
        }

        // Mod + Arrow Up
        if (isMod && event.key === 'ArrowUp' && config.onModArrowUp) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onModArrowUp(event.shiftKey);

            return;
        }

        // Mod + Arrow Down
        if (isMod && event.key === 'ArrowDown' && config.onModArrowDown) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onModArrowDown(event.shiftKey);

            return;
        }

        // Arrow Up
        if (!isMod && event.key === 'ArrowUp' && config.onArrowUp) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onArrowUp(event.shiftKey);
        }

        // Arrow Down
        if (!isMod && event.key === 'ArrowDown' && config.onArrowDown) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onArrowDown(event.shiftKey);
        }

        // Arrow Left
        if (!isMod && event.key === 'ArrowLeft' && config.onArrowLeft) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onArrowLeft(event.shiftKey);
        }

        // Arrow Right
        if (!isMod && event.key === 'ArrowRight' && config.onArrowRight) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onArrowRight(event.shiftKey);
        }

        // Enter
        if (!isMod && event.key === 'Enter' && config.onEnter) {
            if (isDialogOpen && !shouldAllowWhenDialogOpen('onEnter')) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onEnter();
        }

        // Escape
        if (!isMod && event.key === 'Escape' && config.onEscape) {
            if (isDialogOpen && !shouldAllowWhenDialogOpen('onEscape')) {
                return;
            }

            if (isInInput && !shouldAllowInInput('onEscape')) {
                return;
            }

            if (isSearchVisible) {
                return;
            }

            event.preventDefault();
            config.onEscape();
        }

        // Delete/Backspace
        if (
            !isMod &&
            (event.key === 'Backspace' || event.key === 'Delete') &&
            config.onBackspaceOrDelete
        ) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onBackspaceOrDelete();
        }

        // Backslash
        if (!isMod && event.key === '\\' && config.onBackslash) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onBackslash();
        }

        // Select All (Mod + A)
        if (isMod && event.key === 'a' && config.onSelectAll) {
            if (isDialogOpen) {
                return;
            }

            if (isInInput) {
                return;
            }

            event.preventDefault();
            config.onSelectAll();
        }

        // Copy (Mod + C)
        if (isMod && event.key === 'c' && config.onCopy) {
            if (isDialogOpen && !shouldAllowWhenDialogOpen('onCopy')) {
                return;
            }

            if (isInInput && !shouldAllowInInput('onCopy')) {
                return;
            }

            event.preventDefault();
            config.onCopy();
        }

        // Paste (Mod + V)
        if (isMod && event.key === 'v' && config.onPaste) {
            if (isDialogOpen && !shouldAllowWhenDialogOpen('onPaste')) {
                return;
            }

            if (isInInput && !shouldAllowInInput('onPaste')) {
                return;
            }

            event.preventDefault();
            navigator.clipboard
                .readText()
                .then((text) => {
                    config.onPaste!(text);
                })
                .catch((err) => {
                    console.error('Failed to read clipboard:', err);
                });
        }

        // Undo (Mod + Z)
        if (isMod && event.key === 'z' && config.onUndo) {
            if (isDialogOpen && !shouldAllowWhenDialogOpen('onUndo')) {
                return;
            }

            if (isInInput && !shouldAllowInInput('onUndo')) {
                return;
            }

            event.preventDefault();
            config.onUndo();
        }

        // Save (Mod + S)
        if (isMod && event.key === 's' && config.onSave) {
            if (isDialogOpen && !shouldAllowWhenDialogOpen('onSave')) {
                return;
            }

            if (isInInput && !shouldAllowInInput('onSave')) {
                return;
            }

            event.preventDefault();
            config.onSave();
        }
    }

    window.addEventListener('keydown', setupKeyboardNavigation);

    return () => window.removeEventListener('keydown', setupKeyboardNavigation);
}
