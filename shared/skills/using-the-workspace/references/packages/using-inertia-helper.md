# Using Inertia Helper

Apply this reference only to Vue projects using Inertia. Standalone frontends and browser extensions without Inertia should use their existing state and request patterns.

Import from `workspace-packages/inertia-helper`. Reuse Workspace's behavior instead of implementing it again.

## Organization and Const Names

- Supported actions: `new` for creating, `edit` for editing, `delete` for deleting, `rename` for renaming, `move` for moving, `upload` for uploading, `search` for searching, `restore` for restoring, and `purge` for purging. Correct existing names and all references when the operation clearly matches one of these meanings. For any other operation or unclear intent, stop and ask the developer. Do not disguise the operation, add keywords, or suppress diagnostics without approval. The authoritative allowlist is in `shared/tooling/eslint/rules/consumer/package-inertia-helper-forms-require-supported-action-keywords-P1.js`.

- Name form/dialog/alert dialogs consts as **action + subject + purpose**. For example:
  - Forms: `newKeyForm`, `editKeyForm`, `renameKeyForm`, `moveKeyFileForm`.
  - Dialogs: `newKeyDialog`, `editKeyDialog`, `renameKeyDialog`, `moveKeyFileDialog`.
  - Alert Dialogs: `deleteKeyAlertDialog`, `deleteKeyFileAlertDialog`. 
  - Use `Dialog` for dialogs with forms in them. Use `Alert Dialogs` for dialogs with confirmations.
- Avoid vague names such as `form`, `dialog`, or `uploadForm`. Dialog consts do not need an additional `Form` suffix.
- Openable form names must not contain Selected as a subject word. Use singular/plural subjects: `deleteFileAlertDialog` or `deleteFilesAlertDialog`, never `deleteSelectedFilesAlertDialog`. Rename manually, preserving references and behavior and avoiding binding collisions. This does not ban selection-state objects such as `selectedItems`.
- Give each form or dialog action its own const with one responsibility. Every `useInertiaHelperForm` definition must declare exactly two custom methods: `handleSubmit()` and `submit()`, in that order. Data fields and inherited form methods remain available. Keep broader domain state outside the form.
- Buttons, form events, keyboard handlers, callbacks, and other callers must invoke `handleSubmit(...)`. Never call, pass, or extract the form's `submit` method externally.
- `handleSubmit()` must start with `if (this.processing) return;` on one line, regardless of `minimumLoading`. It owns all validation, normalization, payload preparation, error clearing, and `this.transform(...)` setup.
- Stop failed validation with an early return. Show a toast or set a field error when appropriate. There is no boolean-return contract: success proceeds to the request.
- The final statement of `handleSubmit()` must be `this.submit(...);`. Pass whatever prepared context the request needs. This is the only permitted call site for that form's `submit()`; calls inside branches or nested callbacks do not satisfy it.
- `submit()` sends the request and handles result callbacks. It has no processing guard and never calls `handleSubmit()` before sending its own request. A callback scheduling a later submission must enter through `handleSubmit()` again.
- Open dialogs using `show(values)` or separate opening logic. Opening a confirmation dialog must not trigger submission. Keep queue intake and other domain operations outside the form's two custom methods.
- These methods are explicit application conventions, not automatic library hooks. `handleSubmit()` is required even when no validation or preparation is needed.
- Use method syntax with `this` for the form's `handleSubmit()` and `submit()` methods. Request lifecycle options `onSuccess`, `onFinish`, and `onError` must instead use explicit `function (...) { ... }` expressions, not function references, arrows, or shorthand methods. Preserve callback arguments and return values; do not add absent callbacks. When a callback needs the form instance, capture it in a local const.

## Capabilities

Pass exactly one inline object with `config` first and `form` second. Both are explicit inline objects formatted across multiple lines. Declare `openable` and `minimumLoading` as explicit boolean literals in config; do not allow later unknown spreads or computed keys to override them. Form fields and methods must be declared explicitly rather than spread or selected by unknown computed names. Names ending in Dialog or AlertDialog require `openable: true`. When first creating an action, use these config defaults:

- Forms: `{ openable: false, minimumLoading: false }`.
- Dialogs and alert dialogs: `{ openable: true, minimumLoading: true }`.

These are rules of thumb. Preserve explicit user overrides.

| API | Description | Use Scenario | Required | Dependencies |
| --- | --- | --- | --- | --- |
| `useInertiaHelperForm({config, form})` | Inertia form data plus bound custom methods/getters/setters. HTTP methods still work with a custom `submit()`. | Keep a form's data and behavior together. | Default form pattern. | |
| Inherited form API | Processing, errors, upload progress, dirty/success state, HTTP methods, transforms, defaults, resetting, validation-error methods, and cancellation. | Submit requests and manage form state without duplicating built-in behavior. | Included automatically. | |
| `openable: true` | Adds `isOpen` (initially false), `show(values?)`, `hide()`, and `setOpen(open)`. | Forms presented in a dialog, sheet, drawer, or similar surface. | No | |
| `minimumLoading: true` | Minimum request-processing duration; delays success/error/finish handling and error replacement; blocks repeat HTTP submissions. Defaults to 1,000 ms; override with `minimumLoadingDuration`. | Prevent loading indicators from flickering during quick requests. | The boolean is required; enabling it is optional. | |
| `toastFlashMessages(page)` | Displays `page.props.flash.success` and `.error` through `toast.success()` and `toast.error()`. | Show server-provided success/error feedback, usually in `onSuccess`. | No; explicitly called. | `vue-sonner` and a mounted Toaster. |
| `toastFirstValidationError(errors)` | Displays the first validation error through `toast.error()`. | Show validation feedback, usually in `onError`. | No; explicitly called. | `vue-sonner` and a mounted Toaster. |

Set `minimumLoading` explicitly; it is required. Always begin `handleSubmit()` with the processing guard, whether this option is `true` or `false`. 

Do not redefine managed members or create duplicate processing/error refs. 

## Lifecycle: Do Not Duplicate

- `show()` opens; `show(values)` also assigns supplied fields. Neither resets fields, changes defaults, nor clears errors.
- `hide()` closes, resets fields to current defaults, and clears errors. `setOpen(false)` calls `hide()`; `setOpen(true)` calls `show()`.
- After success, `this.hide()` is sufficient for an openable form. Do not also reset fields, clear errors, or add a close watcher.
- Success does not automatically close or reset a form. An inline add-key form may need an explicit success reset.
- Bind `:open="editKeyDialog.isOpen"` and `@update:open="editKeyDialog.setOpen"`. Direct assignment or `v-model:open` bypasses close cleanup.
- Closing does not cancel requests. Guard closing while processing when needed.
- Local validation, preparation, queue handling, and domain-specific cleanup remain application responsibilities.

## Examples

### Keys CRUD

Use one const per action, with separate form and dialog versions. Examples assume `Key` has `uid` and `name`, and the project provides generated `KeyController` actions.

#### Forms

```ts
const newKeyForm = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        name: '',

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            const currentForm = this;

            this.post(KeyController.store().url, {
                onSuccess: function () {
                    currentForm.resetAndClearErrors();
                },
                onError: function (errors) {
                    return toastFirstValidationError(errors);
                },
            });
        },
    },
});

const deleteKeyForm = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uid: '',

        handleSubmit(key: Key): void {
            if (this.processing) return;

            this.uid = key.uid;

            this.submit();
        },

        submit(): void {
            const currentForm = this;

            this.delete(KeyController.deleteMethod(this.uid).url, {
                onSuccess: function () {
                    currentForm.resetAndClearErrors();
                },
                onError: function (errors) {
                    return toastFirstValidationError(errors);
                },
            });
        },
    },
});
```

The UI calls `newKeyForm.handleSubmit()` or `deleteKeyForm.handleSubmit(key)`. The handler guards processing, prepares the form, and finishes with `this.submit()`.

#### Dialogs

```ts
const newKeyDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        name: '',

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            const currentForm = this;

            this.post(KeyController.store().url, {
                onSuccess: function () {
                    currentForm.hide();
                },
                onError: function (errors) {
                    return toastFirstValidationError(errors);
                },
            });
        },
    },
});

const editKeyDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        uid: '',
        name: '',

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            const currentForm = this;

            this.patch(KeyController.update(this.uid).url, {
                onSuccess: function () {
                    currentForm.hide();
                },
                onError: function (errors) {
                    return toastFirstValidationError(errors);
                },
            });
        },
    },
});

const deleteKeyAlertDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        uid: '',
        name: '',

        handleSubmit(): void {
            if (this.processing) return;

            this.submit();
        },

        submit(): void {
            const currentForm = this;

            this.delete(KeyController.deleteMethod(this.uid).url, {
                onSuccess: function () {
                    currentForm.hide();
                },
                onError: function (errors) {
                    return toastFirstValidationError(errors);
                },
            });
        },
    },
});
```

Open with:

- `newKeyDialog.show()`
- `editKeyDialog.show({ uid: key.uid, name: key.name })`
- `deleteKeyAlertDialog.show({ uid: key.uid, name: key.name })`

1. `show()` opens the dialog; `show(values)` also populates the supplied fields.
2. The user edits or confirms the values.
3. The submit/confirm button calls `handleSubmit()`.
4. The confirm action calls `handleSubmit()`, which checks processing, validates and prepares data, and finishes with `this.submit()` to send the request.
