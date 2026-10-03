<script lang="ts">
    import { router } from '@inertiajs/svelte';

    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';

    import CategoryController from '@/actions/App/Http/Controllers/CategoryController';

    let { newCategoryDialog, editCategoryDialog, deleteCategoryDialog, resetSelection, module } = $props();

    function storeCategory(): void {
        router.post(
            CategoryController.store(),
            {
                module,
                name: newCategoryDialog.state.name,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    resetSelection();
                    newCategoryDialog.close();
                },
                onError: () => {},
            },
        );
    }

    function updateCategory(): void {
        router.post(
            CategoryController.update(),
            {
                categoryUid: editCategoryDialog.target?.uid || '',
                name: editCategoryDialog.state.name,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    resetSelection();
                    editCategoryDialog.close();
                },
                onError: () => {},
            },
        );
    }

    function deleteCategory(): void {
        router.post(
            CategoryController.delete(),
            {
                categoryUid: deleteCategoryDialog.target?.uid || '',
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    resetSelection();
                    deleteCategoryDialog.close();
                },
                onError: () => {},
            },
        );
    }
</script>

<!-- New Category -->
<Dialog.Root bind:open={newCategoryDialog.isOpen}>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>New Category</Dialog.Title>
        </Dialog.Header>
        <Form.Container>
            <!-- Name -->
            <Form.InputBlock>
                <Label for="category-name">Name</Label>
                <Input
                    bind:value={newCategoryDialog.state.name}
                    id="category-name"
                    name="name"
                    required
                    placeholder="Enter category name"
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => {
                        if (e.key === 'Enter') storeCategory();
                    }}
                />
            </Form.InputBlock>
        </Form.Container>
        <Dialog.Footer>
            <!-- Cancel -->
            <Button variant="ghost" onclick={() => newCategoryDialog.close}>Cancel</Button>

            <!-- Create -->
            <Button onclick={storeCategory}>Create</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Edit Category -->
<Dialog.Root bind:open={editCategoryDialog.isOpen}>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>Edit Category "{editCategoryDialog.target?.name || ''}"</Dialog.Title>
        </Dialog.Header>
        <Form.Container>
            <!-- Name -->
            <Form.InputBlock>
                <Label for="category-update-name">Name</Label>
                <Input
                    bind:value={editCategoryDialog.state.name}
                    id="category-update-name"
                    name="name"
                    required
                    placeholder="Enter name"
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => {
                        if (e.key === 'Enter') updateCategory();
                    }}
                />
            </Form.InputBlock>
        </Form.Container>
        <Dialog.Footer>
            <!-- Cancel -->
            <Button variant="ghost" onclick={() => editCategoryDialog.close}>Cancel</Button>

            <!-- Save -->
            <Button onclick={updateCategory}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Category -->
<Dialog.Root bind:open={deleteCategoryDialog.isOpen}>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>Delete {deleteCategoryDialog.target?.name}</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>
            <!-- Cancel -->
            <Button variant="ghost" onclick={() => deleteCategoryDialog.close}>Cancel</Button>

            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteCategory()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
