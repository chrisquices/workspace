# Domain code-region examples

Read this when creating, restructuring, or fixing Vue script code regions. Apply it alongside the [ESLint conventions](shared/tooling/eslint/README.md#domains-and-code-regions).

## The requirement

A region represents one coherent responsibility, not merely a container that satisfies ESLint. Passing containment and isolation checks does not prove that the domain boundaries are correct.

Before moving code, identify the responsibilities already present and map their state, methods, computed values, and dependencies. Use that map to choose regions. Do not start with the violations and invent boundaries that make them disappear.

- Keep related state and methods together in meaningful reactive objects.
- Name each region after its main reactive object or Inertia form helper, using readable Title Case: Selected Items, Details Sidebar, Uploads, New Folder, Preferences.
- A region can contain multiple related objects. Do not create a region for each variable or each method.
- Do not group by technical kind, such as Variables, Functions, or Computed.
- Imports, type aliases, interfaces, and the actual top-level `const props` declaration are exempt from region containment. In apps, named type aliases and interfaces must live under a `types` directory and be imported; shared packages may keep local declarations. Do not move ordinary state outside regions to bypass isolation.
- Do not merge unrelated domains, add an outer catch-all region, rename a catch-all object, or relocate declarations merely to silence a diagnostic.
- One region is valid when the script has one responsibility. Neither a minimum region count nor an arbitrary line limit defines a domain.

## Name the region after its main object

The region title should closely match its main object's name. Split camelCase into words and use Title Case. Preserve the action and subject; do not replace them with a different phrasing such as “Folder creation” for `newFolderDialog`.

| Main object | Region title |
| --- | --- |
| `newFolderDialog` | New Folder |
| `renameCustomerDialog` | Rename Customer |
| `deleteItemsAlertDialog` | Delete Items |
| `deleteFolderItemAlertDialog` | Delete Folder Item |
| `selectedItems` | Selected Items |
| `detailsSidebar` | Details Sidebar |
| `preferences` | Preferences |

Omit the UI-container suffix `Dialog` or `AlertDialog`: `renameCustomerDialog` belongs in Rename Customer, and `deleteFolderItemAlertDialog` belongs in Delete Folder Item. Keep words that identify the responsibility itself, such as Sidebar in Details Sidebar.

Inertia Helper form actions are limited to `new` for creating, `edit` for editing, `delete` for deleting, `rename` for renaming, `move` for moving, `upload` for uploading, `search` for searching, `restore` for restoring, and `purge` for purging. Openable helper forms require the Dialog or AlertDialog suffix; subjects may contain multiple words. If the operation clearly matches, correct its name, references, and region title using the standard action. For operations outside those meanings or whose intent is unclear, ask the developer; never disguise the operation, expand the allowlist, or suppress the diagnostic without approval. The [ESLint README](shared/tooling/eslint/README.md#inertia-helper-form-names) identifies the owning rules.

This applies equally to `reactive()` objects and `useInertiaHelperForm()` objects. When a region contains multiple related objects, use the main owner to name it; supporting objects do not each need their own region. Matching a name never justifies combining unrelated responsibilities.

## Wrong: the entire page becomes one domain

These are script excerpts. Imports and the Props declaration are shown in the corrected example below.

```ts
// region --- Library --------------------------------------------------------------------------------------------------

const state = reactive({
    selectedUids: [...props.initialSelectedUids],
    detailsUid: null as string | null,
    detailsOpen: false,
    view: "grid" as "grid" | "table",

    clearSelection() {
        this.selectedUids = [];
    },

    openDetails(uid: string) {
        this.detailsUid = uid;
        this.detailsOpen = true;
    },

    showTable() {
        this.view = "table";
    },
});

// endregion
```

Selection, inspection, and display preferences have separate responsibilities. The name “Library” does not make them one domain. Splitting this into three objects while leaving all three in the same region is still wrong.

## Right: regions follow responsibilities

| Region | Owns | Does not own |
| --- | --- | --- |
| Selected Items | Selected identifiers, clearing selection, selection count | Details visibility or display mode |
| Details Sidebar | Inspected identifier, opening and closing details | Changing the selection |
| Preferences | Grid/table mode and related display choices | Uploading files or deleting items |

```ts
import { computed, reactive } from "vue";

const props = withDefaults(defineProps<{
    initialSelectedUids?: string[];
}>(), {
    initialSelectedUids: () => [],
});

// region --- Selected Items -------------------------------------------------------------------------------------------

const selectedItems = reactive({
    uids: [...props.initialSelectedUids],

    clear() {
        this.uids = [];
    },
});

const selectedItemCount = computed(() => selectedItems.uids.length);

// endregion

// region --- Details Sidebar ------------------------------------------------------------------------------------------

const detailsSidebar = reactive({
    uid: null as string | null,
    isOpen: false,

    open(uid: string) {
        this.uid = uid;
        this.isOpen = true;
    },

    close() {
        this.isOpen = false;
    },
});

// endregion

// region --- Preferences ----------------------------------------------------------------------------------------------

const preferences = reactive({
    view: "grid" as "grid" | "table",

    showTable() {
        this.view = "table";
    },
});

// endregion
```

The declarations have real owners. The selection count stays with selection. Reading props is allowed because the actual props declaration is outside the regions. None of these domains references another private domain.

Calls read naturally: `selectedItems.clear()`, `detailsSidebar.open(uid)`, `preferences.showTable()`. Do not repeat the object subject in names such as `selectedItems.clearSelectedItems()`.

These examples demonstrate domain ownership, not a replacement for the other formatting rules. In a real refactor, preserve initialization order, hoisting requirements, bindings, and behavior.

## Wrong: changing boundaries to hide a dependency

Suppose the details sidebar already clears selection when it opens:

```ts
// region --- Details Sidebar ------------------------------------------------------------------------------------------

const detailsSidebar = reactive({
    uid: null as string | null,
    isOpen: false,

    open(uid: string) {
        selectedItems.clear();
        this.uid = uid;
        this.isOpen = true;
    },
});

// endregion
```

If `selectedItems` belongs to the private Selected Items region, this is a cross-region dependency. Do not “fix” it by:

- Putting Selected Items and Details Sidebar in one Library region.
- Moving `selectedItems` into Details Sidebar just to make the reference local.
- Moving state outside regions, deleting the selection-clearing behavior, or disabling the rule.
- Routing the same dependency through an alias, callback, template, or shared object merely to evade detection.
- Adding the public-visibility marker to a region title.

Keep the dependency visible and explain it to the developer:

> detailsSidebar.open() clears selection owned by the private Selected Items region. Preserving this behavior requires a decision about communication between these domains. I have not merged the regions, removed the behavior, or changed their visibility.

Only the developer may authorize public visibility. Agents must never add `#PUBLIC` to region titles. An existing developer-designated public region can be referenced; it does not make other private regions accessible.

## Right: one region for a genuinely single-purpose script

A component that only manages selection can have a single Selected Items region containing its selected identifiers, selection methods, and computed selection count. Use the Selected Items block above without inventing additional regions.

A component that also manages uploads, folder creation, and details is not single-purpose merely because all those features appear on one page.

## More than one object in a domain

Uploads can own both a queue object and a progress object when both serve the upload workflow. Splitting them into unrelated regions solely because they are separate declarations is unnecessary.

Actual server operations belong to the existing `useInertiaHelperForm` pattern inside their owning domain. Use action-and-subject names with the appropriate suffix, such as `deleteItemsAlertDialog` for an openable confirmation. Do not put Selected in an openable form name: use `deleteFileAlertDialog` for one file and `deleteFilesAlertDialog` for multiple files, not `deleteSelectedFilesAlertDialog`. Ordinary selection-state objects such as `selectedItems` remain valid. Do not replace server workflows with ordinary reactive methods to imitate these local-state examples.

## When fixing existing code

Explain the intended domain map and any blocked dependencies before restructuring. Continue independent authorized work, but leave unresolved dependencies for the developer rather than manufacturing a passing result.

Success means responsibilities are correctly separated and behavior is preserved. A clean lint report alone is insufficient.

