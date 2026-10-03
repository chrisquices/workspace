export function droppableFolder(
    node: HTMLElement,
    params?: {
        targetUid: string | null;
        onDrop: (draggedUid: string, targetUid: string | null) => void;
    },
) {
    if (!params) {
        return;
    }

    let { targetUid, onDrop } = params;

    function handleDragOver(e: DragEvent) {
        e.preventDefault();
        node.classList.add('!bg-accent/20', 'rounded-md');
    }

    function handleDragLeave() {
        node.classList.remove('!bg-accent/20', 'rounded-md');
    }

    function handleDrop(e: DragEvent) {
        e.preventDefault();
        node.classList.remove('!bg-accent/20', 'rounded-md');

        const draggedUid = e.dataTransfer?.getData('text/plain');

        // Prevent dropping a file onto the element that represents itself
        if (!draggedUid || draggedUid === targetUid) {
            return;
        }

        // Use the potentially updated onDrop and targetUid
        onDrop(draggedUid, targetUid);
    }

    node.addEventListener('dragover', handleDragOver);
    node.addEventListener('dragleave', handleDragLeave);
    node.addEventListener('drop', handleDrop);

    return {
        // Svelte will call this function when params change.
        update(newParams?: {
            targetUid: string | null;
            onDrop: (draggedUid: string, targetUid: string | null) => void;
        }) {
            if (!newParams) {
                return;
            }

            targetUid = newParams.targetUid;
            onDrop = newParams.onDrop;
        },

        destroy() {
            node.removeEventListener('dragover', handleDragOver);
            node.removeEventListener('dragleave', handleDragLeave);
            node.removeEventListener('drop', handleDrop);
        },
    };
}
