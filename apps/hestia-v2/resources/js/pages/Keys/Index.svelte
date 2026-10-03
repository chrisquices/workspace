<script lang="ts">
    void [CopyIcon, LockIcon, PencilIcon, PlusIcon, RefreshCwIcon, Trash2Icon, Avatar, Card, ContextMenu, Detail, Dialog, Empty, Form, Select, Table];

    import { router } from '@inertiajs/svelte';
    import CopyIcon from '@lucide/svelte/icons/copy';
    import KeyRoundIcon from '@lucide/svelte/icons/key-round';
    import LockIcon from '@lucide/svelte/icons/lock';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import { onMount } from 'svelte';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';
    import KeyController from '@/actions/App/Http/Controllers/KeyController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import * as Avatar from '@/components/ui/avatar';
    import { Badge } from '@/components/ui/badge';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import { Checkbox } from '@/components/ui/checkbox';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Detail from '@/components/ui/detail';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import * as Select from '@/components/ui/select';
    import { Slider } from '@/components/ui/slider';
    import * as Table from '@/components/ui/table';
    import { Textarea } from '@/components/ui/textarea';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { loading } from '@/lib/stores/loading.svelte';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Category } from '@/lib/types/categories';
    import type { Key, KeyType } from '@/lib/types/keys';
    import { copyToClipboard, csrfToken } from '@/lib/utils';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { navigateTableItems } from '@/lib/utils/navigation';
    import BottomBar from '@/components/BottomBar.svelte';
    import Grid2x2Icon from '@lucide/svelte/icons/grid-2x2';
    import ListIcon from '@lucide/svelte/icons/list';
    import FileUpIcon from '@lucide/svelte/icons/file-up';
    import * as Sidebar from '@/components/ui/sidebar';

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        selectedKey: Key | null;
        isUnlocked: boolean;
        keys: Key[];
        remainingSeconds: number;
        isDemo: boolean;
    }

    let {
        selectedCategory,
        selectedKey,
        isUnlocked,
        categories,
        keys,
        remainingSeconds,
        isDemo
    }: Props = $props();

    let unlockPassword = $state('');
    let pollInterval: ReturnType<typeof setInterval> | null = null;
    let filteredKeys = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? keys
            : keys.filter((item: Key) => {
                const q = $searchStore.query.toLowerCase().trim();

                return (
                    item.name.toLowerCase().includes(q) ||
                    (item.passwordWebsiteUrl && item.passwordWebsiteUrl.toLowerCase().includes(q)) ||
                    (item.passwordUsername && item.passwordUsername.toLowerCase().includes(q)) ||
                    (item.bankAccountBankName && item.bankAccountBankName.toLowerCase().includes(q)) ||
                    (item.creditCardCardholderName && item.creditCardCardholderName.toLowerCase().includes(q)) ||
                    (item.databaseCredentialHost && item.databaseCredentialHost.toLowerCase().includes(q)) ||
                    (item.licenseKeyOwnerEmail && item.licenseKeyOwnerEmail.toLowerCase().includes(q)) ||
                    (item.apiKeyUrl && item.apiKeyUrl.toLowerCase().includes(q))
                );
            })
    );

    let selectableItemsUids = $derived(keys.map((item: Key) => item.uid));

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    const emptyKeyState = {
        type: 'password' as KeyType,
        name: '',
        // Password
        passwordWebsiteUrl: '',
        passwordUsername: '',
        passwordPassword: '',
        // Bank Account
        bankAccountBankName: '',
        bankAccountAccountType: '',
        bankAccountAccountNumber: '',
        bankAccountRoutingNumber: '',
        // Credit Card
        creditCardCardholderName: '',
        creditCardNumber: '',
        creditCardExpiryMonth: '',
        creditCardExpiryYear: '',
        creditCardCvv: '',
        creditCardBillingAddress: '',
        // Crypto Wallet
        cryptoWalletWalletAddress: '',
        cryptoWalletSeedPhrase: '',
        cryptoWalletPrivateKey: '',
        // Recovery Codes
        recoveryCodesCodes: '',
        // API Key
        apiKeyUrl: '',
        apiKeyKey: '',
        // SSH Key
        sshKeyPublicKey: '',
        sshKeyPrivateKey: '',
        // Database Credential
        databaseCredentialHost: '',
        databaseCredentialPort: '',
        databaseCredentialDatabaseName: '',
        databaseCredentialUser: '',
        databaseCredentialPassword: '',
        // License Key
        licenseKeyOwnerEmail: '',
        licenseKeyFile: '',
        // Universal
        notes: ''
    };

    let newKeyDialog = createDialog({ ...emptyKeyState });
    let editKeyDialog = createDialog({ ...emptyKeyState });
    let deleteKeyDialog = createDialog<Key>();
    let deleteMultipleKeysDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function handleNavigate(uid: string) {
        selected.set(new Set([uid]));
        lastSelected.set(uid);
        document.querySelector(`[data-item-uid="${uid}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }

    function selectKey(item: Key): void {
        router.visit(`/keys/${item.uid}`, {
            preserveState: true,
            preserveScroll: true,
            only: [
                'selectedKey'
            ]
        });
    }

    $effect(() => {
        return setupKeyboardNavigation({
            onArrowUp: () => {
                navigateTableItems(-1, filteredKeys, $lastSelected, handleNavigate);
            },
            onArrowDown: () => {
                navigateTableItems(1, filteredKeys, $lastSelected, handleNavigate);
            },
            onEnter: () => {
                if ($selected.size === 1) {
                    const item = filteredKeys.find((p: Key) => p.uid === get(lastSelected));

                    if (item) {
                        selectKey(item);
                    }
                }
            },
            onEscape: () => resetSelection(),
            onModBackspaceOrDelete: () => {
                if ($selected.size === 1) {
                    const item = filteredKeys.find((p: Key) => p.uid === Array.from($selected)[0]);

                    if (item) {
                        deleteKeyDialog.open(item);
                    }
                } else if ($selected.size > 1) {
                    deleteMultipleKeysDialog.open();
                }
            },
            onSelectAll: () => {
                selected.set(new Set(filteredKeys.map((item: Key) => item.uid)));
            },
            onSave: () => {
                if (newKeyDialog.isOpen) {
                    (document.getElementById('AddKeyForm') as HTMLFormElement)?.requestSubmit();
                } else if (editKeyDialog.isOpen) {
                    (document.getElementById('EditKeyForm') as HTMLFormElement)?.requestSubmit();
                }
            },
            allowWhenDialogOpen: {
                onSave: () => true
            },
            allowInInput: {
                onSave: () => true
            }
        });
    });

    // endregion

    // region --- Store Key --------------------------------------------------------------------------------------------
    function storeKey(): void {
        if (!newKeyDialog.state.name) {
            toast.error('Name is required');

            return;
        }

        router.post(
            KeyController.store(),
            {
                categoryUid: selectedCategory?.uid ?? '',
                type: newKeyDialog.state.type,
                name: newKeyDialog.state.name,

                // Password
                passwordWebsiteUrl: newKeyDialog.state.passwordWebsiteUrl || null,
                passwordUsername: newKeyDialog.state.passwordUsername || null,
                passwordPassword: newKeyDialog.state.passwordPassword || null,

                // Bank Account
                bankAccountBankName: newKeyDialog.state.bankAccountBankName || null,
                bankAccountAccountType: newKeyDialog.state.bankAccountAccountType || null,
                bankAccountAccountNumber: newKeyDialog.state.bankAccountAccountNumber || null,
                bankAccountRoutingNumber: newKeyDialog.state.bankAccountRoutingNumber || null,

                // Credit Card
                creditCardCardholderName: newKeyDialog.state.creditCardCardholderName || null,
                creditCardNumber: newKeyDialog.state.creditCardNumber || null,
                creditCardExpiryMonth: newKeyDialog.state.creditCardExpiryMonth || null,
                creditCardExpiryYear: newKeyDialog.state.creditCardExpiryYear || null,
                creditCardCvv: newKeyDialog.state.creditCardCvv || null,
                creditCardBillingAddress: newKeyDialog.state.creditCardBillingAddress || null,

                // Crypto Wallet
                cryptoWalletWalletAddress: newKeyDialog.state.cryptoWalletWalletAddress || null,
                cryptoWalletSeedPhrase: newKeyDialog.state.cryptoWalletSeedPhrase || null,
                cryptoWalletPrivateKey: newKeyDialog.state.cryptoWalletPrivateKey || null,

                // Recovery Codes
                recoveryCodesCodes: newKeyDialog.state.recoveryCodesCodes || null,

                // API Key
                apiKeyUrl: newKeyDialog.state.apiKeyUrl || null,
                apiKeyKey: newKeyDialog.state.apiKeyKey || null,

                // SSH Key
                sshKeyPublicKey: newKeyDialog.state.sshKeyPublicKey || null,
                sshKeyPrivateKey: newKeyDialog.state.sshKeyPrivateKey || null,

                // Database Credential
                databaseCredentialHost: newKeyDialog.state.databaseCredentialHost || null,
                databaseCredentialPort: newKeyDialog.state.databaseCredentialPort || null,
                databaseCredentialDatabaseName: newKeyDialog.state.databaseCredentialDatabaseName || null,
                databaseCredentialUser: newKeyDialog.state.databaseCredentialUser || null,
                databaseCredentialPassword: newKeyDialog.state.databaseCredentialPassword || null,

                // License Key
                licenseKeyOwnerEmail: newKeyDialog.state.licenseKeyOwnerEmail || null,
                licenseKeyFile: newKeyDialog.state.licenseKeyFile || null,

                // Universal
                notes: newKeyDialog.state.notes || null
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Creating key');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(3000, () => newKeyDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to create key'));
                }
            }
        );
    }

    // endregion

    // region --- Update Key -------------------------------------------------------------------------------------------
    function updateKey(): void {
        const uid = editKeyDialog.target?.uid;

        if (!uid) {
            return;
        }

        if (!editKeyDialog.state.name) {
            toast.error('Name is required');

            return;
        }

        router.post(
            KeyController.update(),
            {
                keyUid: uid,
                type: editKeyDialog.state.type,
                name: editKeyDialog.state.name,

                // Password
                passwordWebsiteUrl: editKeyDialog.state.passwordWebsiteUrl || null,
                passwordUsername: editKeyDialog.state.passwordUsername || null,
                passwordPassword: editKeyDialog.state.passwordPassword || null,

                // Bank Account
                bankAccountBankName: editKeyDialog.state.bankAccountBankName || null,
                bankAccountAccountType: editKeyDialog.state.bankAccountAccountType || null,
                bankAccountAccountNumber: editKeyDialog.state.bankAccountAccountNumber || null,
                bankAccountRoutingNumber: editKeyDialog.state.bankAccountRoutingNumber || null,

                // Credit Card
                creditCardCardholderName: editKeyDialog.state.creditCardCardholderName || null,
                creditCardNumber: editKeyDialog.state.creditCardNumber || null,
                creditCardExpiryMonth: editKeyDialog.state.creditCardExpiryMonth || null,
                creditCardExpiryYear: editKeyDialog.state.creditCardExpiryYear || null,
                creditCardCvv: editKeyDialog.state.creditCardCvv || null,
                creditCardBillingAddress: editKeyDialog.state.creditCardBillingAddress || null,

                // Crypto Wallet
                cryptoWalletWalletAddress: editKeyDialog.state.cryptoWalletWalletAddress || null,
                cryptoWalletSeedPhrase: editKeyDialog.state.cryptoWalletSeedPhrase || null,
                cryptoWalletPrivateKey: editKeyDialog.state.cryptoWalletPrivateKey || null,

                // Recovery Codes
                recoveryCodesCodes: editKeyDialog.state.recoveryCodesCodes || null,

                // API Key
                apiKeyUrl: editKeyDialog.state.apiKeyUrl || null,
                apiKeyKey: editKeyDialog.state.apiKeyKey || null,

                // SSH Key
                sshKeyPublicKey: editKeyDialog.state.sshKeyPublicKey || null,
                sshKeyPrivateKey: editKeyDialog.state.sshKeyPrivateKey || null,

                // Database Credential
                databaseCredentialHost: editKeyDialog.state.databaseCredentialHost || null,
                databaseCredentialPort: editKeyDialog.state.databaseCredentialPort || null,
                databaseCredentialDatabaseName: editKeyDialog.state.databaseCredentialDatabaseName || null,
                databaseCredentialUser: editKeyDialog.state.databaseCredentialUser || null,
                databaseCredentialPassword: editKeyDialog.state.databaseCredentialPassword || null,

                // License Key
                licenseKeyOwnerEmail: editKeyDialog.state.licenseKeyOwnerEmail || null,
                licenseKeyFile: editKeyDialog.state.licenseKeyFile || null,

                // Universal
                notes: editKeyDialog.state.notes || null
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Updating key');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(3000, () => editKeyDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to update key'));
                }
            }
        );
    }

    // endregion

    // region --- Delete Key -------------------------------------------------------------------------------------------
    async function deleteKey(keyUid?: string): Promise<void> {
        const uid = keyUid ?? deleteKeyDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            KeyController.delete(),
            {
                keyUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Deleting key');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => deleteKeyDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to delete key'));
                }
            }
        );
    }

    // endregion

    // region --- Delete Multiple Keys ---------------------------------------------------------------------------------
    async function deleteMultipleKeys(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        loading.startLoading('Deleting keys');
        loading.hold();

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    KeyController.delete(),
                    {
                        keyUid: uid
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: () => {
                            failCount++;
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });
        }

        loading.finishLoading(1000, () => {
            resetSelection();
            deleteMultipleKeysDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} key${failCount > 1 ? 's' : ''} failed to delete`);
            }
        });
    }

    // endregion

    // region --- Visible Fields ---------------------------------------------------------------------------------------
    let visibleFields = $state<Record<string, boolean>>({});

    $effect(() => {
        selectedKey;
        visibleFields = {};
    });

    // endregion

    // region --- Type Helpers -----------------------------------------------------------------------------------------
    const KEY_TYPE_SECTIONS: Array<{ label: string; type: KeyType }> = [
        { label: 'Passwords', type: 'password' },
        { label: 'Bank Accounts', type: 'bank_account' },
        { label: 'Credit Cards', type: 'credit_card' },
        { label: 'Crypto Wallets', type: 'crypto_wallet' },
        { label: 'Recovery Codes', type: 'recovery_codes' },
        { label: 'API Keys', type: 'api_key' },
        { label: 'SSH Keys', type: 'ssh_key' },
        { label: 'Database Credentials', type: 'database_credential' },
        { label: 'License Keys', type: 'license_key' }
    ];

    const KEY_TYPE_LABELS: Record<KeyType, string> = {
        password: 'Password',
        bank_account: 'Bank Account',
        credit_card: 'Credit Card',
        crypto_wallet: 'Crypto Wallet',
        recovery_codes: 'Recovery Codes',
        api_key: 'API Key',
        ssh_key: 'SSH Key',
        database_credential: 'Database Credential',
        license_key: 'License Key'
    };

    function getKeySubtitle(item: Key): string {
        switch (item.type) {
            case 'password':
                return item.passwordUsername ?? '';
            case 'bank_account':
                return item.bankAccountBankName ?? '';
            case 'credit_card':
                return item.creditCardCardholderName ?? '';
            case 'crypto_wallet':
                return item.cryptoWalletWalletAddress ? item.cryptoWalletWalletAddress.substring(0, 20) + '…' : '';
            case 'recovery_codes':
                return '';
            case 'api_key':
                return item.apiKeyUrl ?? '';
            case 'ssh_key':
                return item.sshKeyPublicKey ? item.sshKeyPublicKey.substring(0, 30) + '…' : '';
            case 'database_credential':
                return item.databaseCredentialHost ?? '';
            case 'license_key':
                return item.licenseKeyOwnerEmail ?? '';
            default:
                return '';
        }
    }

    // endregion

    // region --- Unlock -----------------------------------------------------------------------------------------------
    async function unlock(): Promise<void> {
        try {
            const response = await fetch(KeyController.vaultUnlock.url(), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken()
                },
                body: JSON.stringify({
                    password: unlockPassword,
                    categoryUid: selectedCategory.uid
                })
            });

            if (response.status === 422) {
                toast.error('Invalid password');

                return;
            }

            if (!response.ok) {
                toast.error('Failed to unlock vault');

                return;
            }

            const data = await response.json();
            categories = data.categories;
            selectedCategory = data.selectedCategory;
            keys = data.keys;
            remainingSeconds = data.remainingSeconds ?? 300;
            isUnlocked = true;
        } catch (error) {
            toast.error('Failed to unlock vault');
        }
    }

    // endregion

    // region --- Timer / Polling --------------------------------------------------------------------------------------
    function startPolling(): void {
        if (pollInterval) {
            return;
        }

        pollInterval = setInterval(async () => {
            try {
                const res = await fetch('/keys/vault/status', {
                    headers: {
                        'X-CSRF-TOKEN': csrfToken()
                    }
                });
                const data = await res.json();

                if (!data.unlocked) {
                    isUnlocked = false;
                    keys = [];
                    remainingSeconds = 0;
                    stopPolling();
                } else {
                    remainingSeconds = data.remainingSeconds;
                }
            } catch {
                // ignore network errors during poll
            }
        }, 1000);
    }

    function stopPolling(): void {
        if (pollInterval) {
            clearInterval(pollInterval);
            pollInterval = null;
        }
    }

    function formatTime(seconds: number): string {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;

        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    onMount(() => {
        return () => stopPolling();
    });

    $effect(() => {
        if (isUnlocked) {
            startPolling();
        } else {
            stopPolling();
        }
    });

    // endregion

    // region --- Password Generator -----------------------------------------------------------------------------------
    let passwordGenerator = $state({ length: 20, useUppercase: true, useDigits: true, useSymbols: true });

    function generatePassword(): string {
        let chars = 'abcdefghijklmnopqrstuvwxyz';

        if (passwordGenerator.useUppercase) {
            chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        }

        if (passwordGenerator.useDigits) {
            chars += '0123456789';
        }

        if (passwordGenerator.useSymbols) {
            chars += '!@#$%&*';
        }

        let password = '';

        for (let i = 0; i < passwordGenerator.length; i++) {
            password += chars[Math.floor(Math.random() * chars.length)];
        }

        return password;
    }

    function handleGeneratePassword(): void {
        const pwd = generatePassword();
        newKeyDialog.state.passwordPassword = pwd;
        editKeyDialog.state.passwordPassword = pwd;
    }

    // endregion

    // region --- File Upload ------------------------------------------------------------------------------------------
    function handleFileUpload(e: Event, dialog: typeof newKeyDialog | typeof editKeyDialog): void {
        const file = (e.currentTarget as HTMLInputElement).files?.[0];

        if (!file) {
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            dialog.state.licenseKeyFile = reader.result as string;
        };
        reader.readAsDataURL(file);
    }

    // endregion

    // region --- Open Edit Dialog -------------------------------------------------------------------------------------
    function openEditDialog(item: Key): void {
        editKeyDialog.open(item, {
            type: item.type,
            name: item.name ?? '',

            // Password
            passwordWebsiteUrl: item.passwordWebsiteUrl ?? '',
            passwordUsername: item.passwordUsername ?? '',
            passwordPassword: item.passwordPassword ?? '',

            // Bank Account
            bankAccountBankName: item.bankAccountBankName ?? '',
            bankAccountAccountType: item.bankAccountAccountType ?? '',
            bankAccountAccountNumber: item.bankAccountAccountNumber ?? '',
            bankAccountRoutingNumber: item.bankAccountRoutingNumber ?? '',

            // Credit Card
            creditCardCardholderName: item.creditCardCardholderName ?? '',
            creditCardNumber: item.creditCardNumber ?? '',
            creditCardExpiryMonth: item.creditCardExpiryMonth ?? '',
            creditCardExpiryYear: item.creditCardExpiryYear ?? '',
            creditCardCvv: item.creditCardCvv ?? '',
            creditCardBillingAddress: item.creditCardBillingAddress ?? '',

            // Crypto Wallet
            cryptoWalletWalletAddress: item.cryptoWalletWalletAddress ?? '',
            cryptoWalletSeedPhrase: item.cryptoWalletSeedPhrase ?? '',
            cryptoWalletPrivateKey: item.cryptoWalletPrivateKey ?? '',

            // Recovery Codes
            recoveryCodesCodes: item.recoveryCodesCodes ?? '',

            // API Key
            apiKeyUrl: item.apiKeyUrl ?? '',
            apiKeyKey: item.apiKeyKey ?? '',

            // SSH Key
            sshKeyPublicKey: item.sshKeyPublicKey ?? '',
            sshKeyPrivateKey: item.sshKeyPrivateKey ?? '',

            // Database Credential
            databaseCredentialHost: item.databaseCredentialHost ?? '',
            databaseCredentialPort: item.databaseCredentialPort ?? '',
            databaseCredentialDatabaseName: item.databaseCredentialDatabaseName ?? '',
            databaseCredentialUser: item.databaseCredentialUser ?? '',
            databaseCredentialPassword: item.databaseCredentialPassword ?? '',

            // License Key
            licenseKeyOwnerEmail: item.licenseKeyOwnerEmail ?? '',
            licenseKeyFile: item.licenseKeyFile ?? '',

            // Universal
            notes: item.notes ?? ''
        });
    }

    // endregion
</script>

<AppLayout>
    <div
        class="w-full grow min-h-0 flex flex-row"
        role="presentation"
        onclick={resetSelection}
    >

        {#if !isUnlocked}
            <!-- Enter Password  -->
            <Card.Content class="grow items-center justify-center">
                <Detail.Root>

                    <!-- Password -->
                    <Detail.Block>
                        <Input
                            bind:value={unlockPassword}
                            class="w-64"
                            id="unlockPassword"
                            type="password"
                            required
                            placeholder="Enter your password"
                            autofocus
                            onkeydown={(e) => {
                                    if (e.key === 'Enter') {
                                        unlock();
                                    }
                                }}
                        />
                        <Button onclick={() => unlock()}>Unlock</Button>

                    </Detail.Block>

                    <!-- Unlock -->

                    {#if isDemo}
                        <div class="flex flex-col gap-4 h-full items-center justify-center">
                            <span class="text-center">For Demo purposes</span>
                            <span class="text-center">Your password is "password"</span>
                        </div>
                    {/if}
                </Detail.Root>
            </Card.Content>
        {:else}

            <!-- Content: List of Keys -->
            <Card.Content class="grow p-6">

                <!-- Keys -->
                {#if keys.length}
                    {#if filteredKeys.length}
                        <Table.Root>
                            <Table.Header>
                                <Table.Row>
                                    <Table.Head>Name</Table.Head>
                                    <Table.Head></Table.Head>
                                </Table.Row>
                            </Table.Header>

                            <Table.Body>
                                {#each filteredKeys as item (item.uid)}
                                    <ContextMenu.Root>
                                        <ContextMenu.Trigger class="contents">
                                            <Table.Row
                                                data-item
                                                data-item-uid={item.uid}
                                                selectableItem={{uid: item.uid, items: selectableItemsUids}}
                                                isSelected={$selected.has(item.uid)}
                                                draggableItem={item}
                                                onclick={() => selectKey(item)}
                                            >

                                                <!-- Name  -->
                                                <Table.Cell>
                                                    <div class="flex items-center gap-4">

                                                        <Avatar.Root mini>
                                                            <Avatar.Image src={item.favicon} alt={item.name} />
                                                            <Avatar.Fallback>
                                                                <KeyRoundIcon />
                                                            </Avatar.Fallback>
                                                        </Avatar.Root>

                                                        <p class="truncate text-ellipsis">{item.name}</p>
                                                    </div>
                                                </Table.Cell>

                                                <!-- Key Subtitle -->
                                                <Table.Cell class="text-muted">
                                                    {#if getKeySubtitle(item)}
                                                        <div class="text-text-muted truncate">
                                                            {getKeySubtitle(item)}
                                                        </div>
                                                    {/if}
                                                </Table.Cell>
                                            </Table.Row>
                                        </ContextMenu.Trigger>

                                        <ContextMenu.Content>

                                            <!-- Key Name -->
                                            <ContextMenu.Item disabled>
                                                <KeyRoundIcon />
                                                {item.name}
                                            </ContextMenu.Item>

                                            <!-- Separator -->
                                            <ContextMenu.Separator />

                                            <!-- Edit Metadata -->
                                            <ContextMenu.Item onclick={() => openEditDialog(item)}>
                                                <PencilIcon />
                                                Edit
                                            </ContextMenu.Item>

                                            <!-- Delete Key -->
                                            {#if $selected.size === 0 || $selected.size === 1}
                                                <ContextMenu.Item onclick={() => deleteKeyDialog.open(item)}>
                                                    <Trash2Icon />
                                                    Delete
                                                </ContextMenu.Item>
                                            {:else}
                                                <!-- Delete Multiple Keys -->
                                                <ContextMenu.Item
                                                    onclick={() => deleteMultipleKeysDialog.open()}>
                                                    <Trash2Icon />
                                                    Delete ({$selected.size})
                                                </ContextMenu.Item>
                                            {/if}
                                        </ContextMenu.Content>
                                    </ContextMenu.Root>
                                {/each}
                            </Table.Body>
                        </Table.Root>
                    {:else}

                        <!-- No results found -->
                        <NoResultsFound />
                    {/if}
                {:else}

                    <!-- No Keys Yet -->
                    <Empty.Root>
                        <Empty.Header>
                            <Empty.Media>
                                <KeyRoundIcon />
                            </Empty.Media>
                            <Empty.Title>No Keys Yet</Empty.Title>
                        </Empty.Header>
                    </Empty.Root>
                {/if}
            </Card.Content>

            <!-- Sidebar: Key Info -->
            <Sidebar.Content class="border-l">
                <Detail.Root class="grow">
                    {#if selectedKey}

                        <!-- Favicon -->
                        <Detail.Preview
                            size="sidebar"
                            aspectRatio="aspect-square"
                            src={selectedKey.favicon}
                            alt={selectedKey.name}
                            backgroundIcon={KeyRoundIcon}
                        />

                        <!-- Type -->
                        <Detail.Block>
                            <Detail.Label>Type</Detail.Label>
                            <Detail.Value>{KEY_TYPE_LABELS[selectedKey.type]}</Detail.Value>
                        </Detail.Block>

                        <!-- Name -->
                        <Detail.Block>
                            <Detail.Label>Name</Detail.Label>
                            <Detail.Value>{selectedKey.name || '-'}</Detail.Value>
                        </Detail.Block>

                        <!-- Password -->

                        <!-- Password: Website -->
                        {#if selectedKey.passwordWebsiteUrl}
                            <Detail.Block>
                                <Detail.Label>Website</Detail.Label>
                                <Detail.Value>{selectedKey.passwordWebsiteUrl}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Password: Username -->
                        {#if selectedKey.passwordUsername}
                            <Detail.Block>
                                <Detail.Label>Username</Detail.Label>
                                <Detail.Value>{selectedKey.passwordUsername}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Password: Password -->
                        {#if selectedKey.passwordPassword}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Password</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['passwordPassword'] = true)}
                                        onmouseleave={() => (visibleFields['passwordPassword'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.passwordPassword ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['passwordPassword'] ? selectedKey.passwordPassword : '••••••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- Bank Account -->

                        <!-- Bank Account: Bank Name -->
                        {#if selectedKey.bankAccountBankName}
                            <Detail.Block>
                                <Detail.Label>Bank</Detail.Label>
                                <Detail.Value>{selectedKey.bankAccountBankName}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Bank Account: Account -->
                        {#if selectedKey.bankAccountAccountType}
                            <Detail.Block>
                                <Detail.Label>Account Type</Detail.Label>
                                <Detail.Value>{selectedKey.bankAccountAccountType}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Bank Account: Account Number -->
                        {#if selectedKey.bankAccountAccountNumber}
                            <Detail.Block>
                                <Detail.Label>Account #</Detail.Label>
                                <Detail.Value>{selectedKey.bankAccountAccountNumber}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Bank Account: Routing Number -->
                        {#if selectedKey.bankAccountRoutingNumber}
                            <Detail.Block>
                                <Detail.Label>Routing #</Detail.Label>
                                <Detail.Value>{selectedKey.bankAccountRoutingNumber}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Credit Card -->

                        <!-- Credit Card: Cardholder -->
                        {#if selectedKey.creditCardCardholderName}
                            <Detail.Block>
                                <Detail.Label>Cardholder</Detail.Label>
                                <Detail.Value>{selectedKey.creditCardCardholderName}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Credit Card: Card Number -->
                        {#if selectedKey.creditCardNumber}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Number</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['creditCardNumber'] = true)}
                                        onmouseleave={() => (visibleFields['creditCardNumber'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.creditCardNumber ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['creditCardNumber']
                                                ? selectedKey.creditCardNumber
                                                : '•••• •••• •••• ••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- Credit Card: Expiry -->
                        {#if selectedKey.creditCardExpiryMonth || selectedKey.creditCardExpiryYear}
                            <Detail.Block>
                                <Detail.Label>Expiry</Detail.Label>
                                <Detail.Value>
                                    {selectedKey.creditCardExpiryMonth ?? '--'}
                                    /{selectedKey.creditCardExpiryYear ?? '--'}
                                </Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Credit Card: CVV -->
                        {#if selectedKey.creditCardCvv}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>CVV</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['creditCardCvv'] = true)}
                                        onmouseleave={() => (visibleFields['creditCardCvv'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.creditCardCvv ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['creditCardCvv'] ? selectedKey.creditCardCvv : '•••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- Crypto Wallet -->

                        <!-- Crypto Wallet: Wallet Address -->
                        {#if selectedKey.cryptoWalletWalletAddress}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Address</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onclick={() => copyToClipboard(selectedKey?.cryptoWalletWalletAddress ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['cryptoWalletWalletAddress']
                                                ? selectedKey.cryptoWalletWalletAddress
                                                : '••••••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- Crypto Wallet: Seed Phrase -->
                        {#if selectedKey.cryptoWalletSeedPhrase}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Seed Phrase</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['cryptoWalletSeedPhrase'] = true)}
                                        onmouseleave={() => (visibleFields['cryptoWalletSeedPhrase'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.cryptoWalletSeedPhrase ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['cryptoWalletSeedPhrase']
                                                ? selectedKey.cryptoWalletSeedPhrase
                                                : '••••••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- Crypto Wallet: Private Key -->
                        {#if selectedKey.cryptoWalletPrivateKey}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Private Key</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['cryptoWalletPrivateKey'] = true)}
                                        onmouseleave={() => (visibleFields['cryptoWalletPrivateKey'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.cryptoWalletPrivateKey ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['cryptoWalletPrivateKey']
                                                ? selectedKey.cryptoWalletPrivateKey
                                                : '••••••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- Recovery Codes -->

                        <!-- Recovery Codes: Codes -->
                        {#if selectedKey.recoveryCodesCodes}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Codes</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['recoveryCodesCodes'] = true)}
                                        onmouseleave={() => (visibleFields['recoveryCodesCodes'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.recoveryCodesCodes ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['recoveryCodesCodes'] ? selectedKey.recoveryCodesCodes : '••••••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- API Key -->

                        <!-- API Key: URL -->
                        {#if selectedKey.apiKeyUrl}
                            <Detail.Block>
                                <Detail.Label>URL</Detail.Label>
                                <Detail.Value>{selectedKey.apiKeyUrl}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- API Key: Key -->
                        {#if selectedKey.apiKeyKey}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Key</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['apiKeyKey'] = true)}
                                        onmouseleave={() => (visibleFields['apiKeyKey'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.apiKeyKey ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['apiKeyKey'] ? selectedKey.apiKeyKey : '••••••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- SSH Key -->

                        <!-- SSH Key Type: Public Key -->
                        {#if selectedKey.sshKeyPublicKey}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Public Key</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onclick={() => copyToClipboard(selectedKey?.sshKeyPublicKey ?? '')}
                                    >
                                        <Detail.Value>
                                            {selectedKey.sshKeyPublicKey}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- SSH Key Type: Private Key -->
                        {#if selectedKey.sshKeyPrivateKey}
                            <div class="flex flex-col gap-2">
                                <Detail.Block>
                                    <Detail.Label>Private Key</Detail.Label>
                                    <button
                                        type="button"
                                        class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                        onmouseenter={() => (visibleFields['sshKeyPrivateKey'] = true)}
                                        onmouseleave={() => (visibleFields['sshKeyPrivateKey'] = false)}
                                        onclick={() => copyToClipboard(selectedKey?.sshKeyPrivateKey ?? '')}
                                    >
                                        <Detail.Value>
                                            {visibleFields['sshKeyPrivateKey'] ? selectedKey.sshKeyPrivateKey : '••••••••'}
                                        </Detail.Value>
                                    </button>
                                </Detail.Block>
                            </div>
                        {/if}

                        <!-- Database Credential -->

                        <!-- Database Credential: Host -->
                        {#if selectedKey.databaseCredentialHost}
                            <Detail.Block>
                                <Detail.Label>Host</Detail.Label>
                                <Detail.Value>{selectedKey.databaseCredentialHost}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Database Credential: Port -->
                        {#if selectedKey.databaseCredentialPort}
                            <Detail.Block>
                                <Detail.Label>Port</Detail.Label>
                                <Detail.Value>{selectedKey.databaseCredentialPort}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Database Credential: Database -->
                        {#if selectedKey.databaseCredentialDatabaseName}
                            <Detail.Block>
                                <Detail.Label>Database</Detail.Label>
                                <Detail.Value>{selectedKey.databaseCredentialDatabaseName}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Database Credential: Username -->
                        {#if selectedKey.databaseCredentialUser}
                            <Detail.Block>
                                <Detail.Label>Username</Detail.Label>
                                <Detail.Value>{selectedKey.databaseCredentialUser}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Database Credential: Password -->
                        {#if selectedKey.databaseCredentialPassword}
                            <Detail.Block>
                                <Detail.Label>Password</Detail.Label>
                                <button
                                    type="button"
                                    class="cursor-pointer select-none hover:text-primary tracking-widest font-medium text-left"
                                    onmouseenter={() => (visibleFields['databaseCredentialPassword'] = true)}
                                    onmouseleave={() => (visibleFields['databaseCredentialPassword'] = false)}
                                    onclick={() => copyToClipboard(selectedKey?.databaseCredentialPassword ?? '')}
                                >
                                    <Detail.Value>
                                        {visibleFields['databaseCredentialPassword']
                                            ? selectedKey.databaseCredentialPassword
                                            : '••••••••'}
                                    </Detail.Value>
                                </button>
                            </Detail.Block>
                        {/if}

                        <!-- License Key -->

                        <!-- License Key: Owner Email -->
                        {#if selectedKey.licenseKeyOwnerEmail}
                            <Detail.Block>
                                <Detail.Label>Owner Email</Detail.Label>
                                <Detail.Value>{selectedKey.licenseKeyOwnerEmail}</Detail.Value>
                            </Detail.Block>
                        {/if}

                        <!-- Notes (universal) -->
                        {#if selectedKey.notes}
                            <Detail.Block>
                                <Detail.Label>Notes</Detail.Label>
                                <Detail.Value>{selectedKey.notes}</Detail.Value>
                            </Detail.Block>
                        {/if}
                    {:else}
                        <div class="text-muted grow min-h-0 h-full flex items-center justify-center">
                            <span>Select a key to view details</span>
                        </div>
                    {/if}
                </Detail.Root>
            </Sidebar.Content>
        {/if}
    </div>

    <!-- Bottom Bar -->
    <BottomBar>

        <!-- Categories -->
        <CategoriesButtonGroup module="keys" categories={categories} selectedCategory={selectedCategory} />

        <!-- Timer -->
        {#if isUnlocked}
            <Badge variant="destructive">
                <LockIcon />
                <p>Vault locks in {formatTime(remainingSeconds)} seconds</p>
            </Badge>

            <!-- New Key -->
            <Button variant="secondary"
                    onclick={() => {
                            handleGeneratePassword();
                            newKeyDialog.open()
                        }}
            >
                <PlusIcon />
            </Button>

            <!-- Edit Key -->
            {#if selectedKey}
                <Button variant="secondary" onclick={() => openEditDialog(selectedKey)}>
                    <PencilIcon />
                </Button>

                <!-- Delete Key -->
                <Button variant="secondary" onclick={() => deleteKeyDialog.open(selectedKey)}>
                    <Trash2Icon />
                </Button>
            {/if}

            <!-- Items Count -->
            <ItemsCount count={filteredKeys.length} selected={$selected.size} />
        {:else}
            <Badge variant="secondary">
                <LockIcon />
                <p>Vault is locked</p>
            </Badge>
        {/if}
    </BottomBar>
</AppLayout>

<!-- Timer -->
{#if isUnlocked}

    <!-- Progress Dialog -->
    <ProgressDialog
        title={progressDialog.state.title}
        isOpen={progressDialog.isOpen}
        itemsProcessed={progressDialog.state.itemsProcessed}
        itemsTotal={progressDialog.state.itemsTotal}
        currentProgressPercentage={progressDialog.state.currentProgressPercentage}
    />

    <!-- Add Key Dialog -->
    <Dialog.Root bind:open={newKeyDialog.isOpen}>
        <Dialog.Content withLoading>
            <Dialog.Header>
                <Dialog.Title>Add Key</Dialog.Title>
            </Dialog.Header>

            <Dialog.Body>

                <!-- Type -->
                <Form.InputBlock>
                    <Label for="add-type">Type</Label>
                    <Select.Root type="single" bind:value={newKeyDialog.state.type}>
                        <Select.Trigger class="w-full" id="add-type">
                            {KEY_TYPE_LABELS[newKeyDialog.state.type] || 'Select type'}
                        </Select.Trigger>
                        <Select.Content>
                            {#each KEY_TYPE_SECTIONS as section (section.label)}
                                <Select.Item value={section.type}>
                                    {section.label}
                                </Select.Item>
                            {/each}
                        </Select.Content>
                    </Select.Root>
                </Form.InputBlock>

                <!-- Name -->
                <Form.InputBlock>
                    <Label for="add-name">Name</Label>
                    <Input bind:value={newKeyDialog.state.name} id="add-name" placeholder="Name" autofocus />
                </Form.InputBlock>

                <!-- Password -->
                {#if newKeyDialog.state.type === 'password'}

                    <!-- Password: Website URL -->
                    <Form.InputBlock>
                        <Label for="add-password-website-url">Website URL</Label>
                        <Input
                            bind:value={newKeyDialog.state.passwordWebsiteUrl}
                            id="add-password-website-url"
                            type="url"
                            placeholder="https://example.com"
                        />
                    </Form.InputBlock>

                    <!-- Password: Username -->
                    <Form.InputBlock>
                        <Label for="add-password-username">Username</Label>
                        <Input bind:value={newKeyDialog.state.passwordUsername} id="add-password-username"
                               placeholder="user@example.com" />
                    </Form.InputBlock>

                    <!-- Password: Password -->
                    <Form.InputBlock>
                        <Label for="add-password-password">Password</Label>
                        <Input
                            bind:value={newKeyDialog.state.passwordPassword}
                            id="add-password-password"
                            type="text"
                            placeholder="Generated password"
                        />
                    </Form.InputBlock>

                    <!-- Password: Length -->
                    <Form.InputBlock class="flex flex-row items-center gap-4 w-full">
                        <Label>Length</Label>
                        <Slider
                            type="single"
                            min={8}
                            max={64}
                            bind:value={passwordGenerator.length}
                            onValueChange={handleGeneratePassword}
                        />
                        <span class=" text-text-muted">{passwordGenerator.length}</span>
                        <Button type="button" size="icon" variant="secondary"
                                onclick={() => handleGeneratePassword()}>
                            <RefreshCwIcon />
                        </Button>
                        <Button
                            type="button"
                            size="icon"
                            variant="secondary"
                            onclick={() => copyToClipboard(newKeyDialog.state.passwordPassword)}
                        >
                            <CopyIcon />
                        </Button>
                    </Form.InputBlock>

                    <!-- Password: Use Capital Letters -->
                    <Form.InputBlock class="flex flex-row">
                        <Label for="add-use-capital-letters" class="grow">Use capital letters (A-Z)</Label>
                        <Checkbox id="add-use-capital-letters" bind:checked={passwordGenerator.useUppercase}
                                  onCheckedChange={handleGeneratePassword} />
                    </Form.InputBlock>

                    <!-- Password: Use Digits -->
                    <Form.InputBlock class="flex flex-row">
                        <Label for="add-use-digits" class="grow">Use digits (0-9)</Label>
                        <Checkbox id="add-use-digits" bind:checked={passwordGenerator.useDigits}
                                  onCheckedChange={handleGeneratePassword} />
                    </Form.InputBlock>

                    <!-- Password: Use Symbols -->
                    <Form.InputBlock class="flex flex-row">
                        <Label for="add-use-symbols" class="grow">Use symbols (@!$%&*)</Label>
                        <Checkbox
                            id="add-use-symbols"
                            bind:checked={passwordGenerator.useSymbols}
                            onCheckedChange={handleGeneratePassword}
                        />
                    </Form.InputBlock>

                    <!-- Bank Account -->
                {:else if newKeyDialog.state.type === 'bank_account'}
                    <!-- Bank Account: Bank Name -->
                    <Form.InputBlock>
                        <Label for="add-bank-account-bank-name">Bank Name</Label>
                        <Input
                            bind:value={newKeyDialog.state.bankAccountBankName}
                            id="add-bank-account-bank-name"
                            placeholder="First National Bank"
                        />
                    </Form.InputBlock>

                    <!-- Bank Account: Account Number -->
                    <Form.InputBlock>
                        <Label for="add-bank-account-account-number">Account Number</Label>
                        <Input bind:value={newKeyDialog.state.bankAccountAccountNumber}
                               id="add-bank-account-account-number"
                               placeholder="••••••••" />
                    </Form.InputBlock>

                    <!-- Bank Account: Routing Number -->
                    <Form.InputBlock>
                        <Label for="add-bank-account-routing-number">Routing Number</Label>
                        <Input bind:value={newKeyDialog.state.bankAccountRoutingNumber}
                               id="add-bank-account-routing-number"
                               placeholder="••••••••" />
                    </Form.InputBlock>

                    <!-- Bank Account: Account Type -->
                    <Form.InputBlock>
                        <Label for="add-bank-account-account-type">Account Type</Label>
                        <Input
                            bind:value={newKeyDialog.state.bankAccountAccountType}
                            id="add-bank-account-account-type"
                            placeholder="Checking / Savings"
                        />
                    </Form.InputBlock>

                    <!-- Credit Card -->
                {:else if newKeyDialog.state.type === 'credit_card'}
                    <!-- Credit Card: Cardholder Name -->
                    <Form.InputBlock>
                        <Label for="add-credit-card-cardholder-name">Cardholder Name</Label>
                        <Input
                            bind:value={newKeyDialog.state.creditCardCardholderName}
                            id="add-credit-card-cardholder-name"
                            placeholder="Jane Doe"
                        />
                    </Form.InputBlock>

                    <!-- Credit Card: Card Number -->
                    <Form.InputBlock>
                        <Label for="add-credit-card-number">Card Number</Label>
                        <Input bind:value={newKeyDialog.state.creditCardNumber} id="add-credit-card-number"
                               placeholder="•••• •••• •••• ••••" />
                    </Form.InputBlock>

                    <!-- Credit Card: Expiry -->
                    <Form.InputBlock class="grid grid-cols-2 gap-4">

                        <!-- Credit Card: Expiry Month -->
                        <Form.InputBlock>
                            <Label for="add-credit-card-expiry-month">Expiry Month</Label>
                            <Input bind:value={newKeyDialog.state.creditCardExpiryMonth}
                                   id="add-credit-card-expiry-month"
                                   placeholder="MM" />
                        </Form.InputBlock>

                        <!-- Credit Card: Expiry Year -->
                        <Form.InputBlock>
                            <Label for="add-credit-card-expiry-year">Expiry Year</Label>
                            <Input bind:value={newKeyDialog.state.creditCardExpiryYear}
                                   id="add-credit-card-expiry-year"
                                   placeholder="YYYY" />
                        </Form.InputBlock>
                    </Form.InputBlock>

                    <!-- Credit Card: CVV -->
                    <Form.InputBlock>
                        <Label for="add-credit-card-cvv">CVV</Label>
                        <Input bind:value={newKeyDialog.state.creditCardCvv} id="add-credit-card-cvv"
                               placeholder="•••" />
                    </Form.InputBlock>

                    <!-- Credit Card: Billing Address -->
                    <Form.InputBlock>
                        <Label for="add-credit-card-billing-address">Billing Address</Label>
                        <Textarea
                            bind:value={newKeyDialog.state.creditCardBillingAddress}
                            id="add-credit-card-billing-address"
                            placeholder="123 Main St…"
                            rows={3}
                        />
                    </Form.InputBlock>

                    <!-- Crypto Wallet -->
                {:else if newKeyDialog.state.type === 'crypto_wallet'}
                    <!-- Crypto Wallet: Wallet Address -->
                    <Form.InputBlock>
                        <Label for="add-crypto-wallet-wallet-address">Wallet Address</Label>
                        <Input bind:value={newKeyDialog.state.cryptoWalletWalletAddress}
                               id="add-crypto-wallet-wallet-address"
                               placeholder="0x…" />
                    </Form.InputBlock>

                    <!-- Crypto Wallet: Seed Phrase -->
                    <Form.InputBlock>
                        <Label for="add-crypto-wallet-seed-phrase">Seed Phrase</Label>
                        <Textarea
                            bind:value={newKeyDialog.state.cryptoWalletSeedPhrase}
                            id="add-crypto-wallet-seed-phrase"
                            placeholder="word1 word2 word3…"
                            rows={3}
                        />
                    </Form.InputBlock>

                    <!-- Crypto Wallet: Private Key -->
                    <Form.InputBlock>
                        <Label for="add-crypto-wallet-private-key">Private Key</Label>
                        <Textarea
                            bind:value={newKeyDialog.state.cryptoWalletPrivateKey}
                            id="add-crypto-wallet-private-key"
                            placeholder="Private key…"
                            rows={3}
                        />
                    </Form.InputBlock>

                    <!-- Recovery Codes -->
                {:else if newKeyDialog.state.type === 'recovery_codes'}

                    <!-- Recovery Codes: Codes -->
                    <Form.InputBlock>
                        <Label for="add-recovery-codes-codes">Recovery Codes</Label>
                        <Textarea
                            bind:value={newKeyDialog.state.recoveryCodesCodes}
                            id="add-recovery-codes-codes"
                            placeholder="One code per line…"
                            rows={6}
                        />
                    </Form.InputBlock>

                    <!-- API Key -->
                {:else if newKeyDialog.state.type === 'api_key'}
                    <!-- API Key: API Key -->
                    <Form.InputBlock>
                        <Label for="add-api-key-key">API Key</Label>
                        <Input bind:value={newKeyDialog.state.apiKeyKey} id="add-api-key-key" placeholder="sk-…" />
                    </Form.InputBlock>

                    <!-- API Key: URL -->
                    <Form.InputBlock>
                        <Label for="add-api-key-url">URL</Label>
                        <Input bind:value={newKeyDialog.state.apiKeyUrl} id="add-api-key-url"
                               placeholder="https://api.example.com" />
                    </Form.InputBlock>

                    <!-- SSH Key -->
                {:else if newKeyDialog.state.type === 'ssh_key'}
                    <!-- SSH Key: Public Key -->
                    <Form.InputBlock>
                        <Label for="add-ssh-key-public-key">Public Key</Label>
                        <Textarea
                            bind:value={newKeyDialog.state.sshKeyPublicKey}
                            id="add-ssh-key-public-key"
                            placeholder="ssh-rsa AAAA…"
                            rows={4}
                        />
                    </Form.InputBlock>

                    <!-- SSH Key: Private Key -->
                    <Form.InputBlock>
                        <Label for="add-ssh-key-private-key">Private Key</Label>
                        <Textarea
                            bind:value={newKeyDialog.state.sshKeyPrivateKey}
                            id="add-ssh-key-private-key"
                            placeholder="-----BEGIN OPENSSH PRIVATE KEY-----…"
                            rows={6}
                        />
                    </Form.InputBlock>

                    <!-- Database Credential -->
                {:else if newKeyDialog.state.type === 'database_credential'}

                    <!-- Database Credential: Host / Port -->
                    <Form.InputBlock class="grid grid-cols-2 gap-4">

                        <!-- Database Credential: Host -->
                        <Form.InputBlock>
                            <Label for="add-database-credential-host">Host</Label>
                            <Input bind:value={newKeyDialog.state.databaseCredentialHost}
                                   id="add-database-credential-host"
                                   placeholder="localhost" />
                        </Form.InputBlock>

                        <!-- Database Credential: Port -->
                        <Form.InputBlock>
                            <Label for="add-database-credential-port">Port</Label>
                            <Input bind:value={newKeyDialog.state.databaseCredentialPort}
                                   id="add-database-credential-port"
                                   placeholder="5432" />
                        </Form.InputBlock>
                    </Form.InputBlock>

                    <!-- Database Credential: Database Name -->
                    <Form.InputBlock>
                        <Label for="add-database-credential-database-name">Database Name</Label>
                        <Input
                            bind:value={newKeyDialog.state.databaseCredentialDatabaseName}
                            id="add-database-credential-database-name"
                            placeholder="mydb"
                        />
                    </Form.InputBlock>

                    <!-- Database Credential: Username -->
                    <Form.InputBlock>
                        <Label for="add-database-credential-user">Username</Label>
                        <Input bind:value={newKeyDialog.state.databaseCredentialUser}
                               id="add-database-credential-user"
                               placeholder="admin" />
                    </Form.InputBlock>

                    <!-- Database Credential: Password -->
                    <Form.InputBlock>
                        <Label for="add-database-credential-password">Password</Label>
                        <Input bind:value={newKeyDialog.state.databaseCredentialPassword}
                               id="add-database-credential-password"
                               placeholder="Password" />
                    </Form.InputBlock>

                    <!-- License Key -->
                {:else if newKeyDialog.state.type === 'license_key'}
                    <!-- License Key: Owner Email -->
                    <Form.InputBlock>
                        <Label for="add-license-key-owner-email">Owner Email</Label>
                        <Input
                            bind:value={newKeyDialog.state.licenseKeyOwnerEmail}
                            id="add-license-key-owner-email"
                            type="email"
                            placeholder="user@example.com"
                        />
                    </Form.InputBlock>

                    <!-- License Key: License File -->
                    <Form.InputBlock>
                        <Label for="add-license-key-file">License File</Label>
                        <input
                            id="add-license-key-file"
                            type="file"
                            class=" file:mr-4 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1 file: file:font-medium hover:file:bg-primary/20 cursor-pointer"
                            onchange={(e) => handleFileUpload(e, newKeyDialog)}
                        />
                    </Form.InputBlock>
                {/if}

                <!-- Notes -->
                <Form.InputBlock>
                    <Label for="add-notes">Notes</Label>
                    <Textarea bind:value={newKeyDialog.state.notes} id="add-notes" placeholder="Additional notes…"
                              rows={2} />
                </Form.InputBlock>
            </Dialog.Body>

            <Dialog.Footer>

                <!-- Create -->
                <Button onclick={() => storeKey()}>Create</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Edit Key Dialog -->
    <Dialog.Root bind:open={editKeyDialog.isOpen}>
        <Dialog.Content withLoading>
            <Dialog.Header>
                <Dialog.Title>Edit Key</Dialog.Title>
            </Dialog.Header>

            <Dialog.Body>

                <!-- Type -->
                <Form.InputBlock>
                    <Label for="edit-type">Type</Label>
                    <Select.Root type="single" bind:value={editKeyDialog.state.type}>
                        <Select.Trigger class="w-full" id="edit-type">
                            {KEY_TYPE_LABELS[editKeyDialog.state.type] || 'Select type'}
                        </Select.Trigger>
                        <Select.Content>
                            {#each KEY_TYPE_SECTIONS as section (section.label)}
                                <Select.Item value={section.type}>
                                    {section.label}
                                </Select.Item>
                            {/each}
                        </Select.Content>
                    </Select.Root>
                </Form.InputBlock>

                <!-- Name -->
                <Form.InputBlock>
                    <Label for="edit-name">Name</Label>
                    <Input bind:value={editKeyDialog.state.name} id="edit-name" placeholder="Name" autofocus />
                </Form.InputBlock>

                <!-- Password -->
                {#if editKeyDialog.state.type === 'password'}

                    <!-- Password: Website URL -->
                    <Form.InputBlock>
                        <Label for="edit-password-website-url">Website URL</Label>
                        <Input
                            bind:value={editKeyDialog.state.passwordWebsiteUrl}
                            id="edit-password-website-url"
                            type="url"
                            placeholder="https://example.com"
                        />
                    </Form.InputBlock>

                    <!-- Password: Username -->
                    <Form.InputBlock>
                        <Label for="edit-password-username">Username</Label>
                        <Input bind:value={editKeyDialog.state.passwordUsername} id="edit-password-username"
                               placeholder="user@example.com" />
                    </Form.InputBlock>

                    <!-- Password: Password -->
                    <Form.InputBlock>
                        <Label for="edit-password-password">Password</Label>
                        <Input
                            bind:value={editKeyDialog.state.passwordPassword}
                            id="edit-password-password"
                            type="text"
                            placeholder="Generated password"
                        />
                    </Form.InputBlock>

                    <!-- Password: Length -->
                    <Form.InputBlock class="flex flex-row items-center gap-4 w-full">
                        <Label>Length</Label>
                        <Slider
                            type="single"
                            min={8}
                            max={64}
                            bind:value={passwordGenerator.length}
                            onValueChange={handleGeneratePassword}
                        />
                        <span class=" text-text-muted">{passwordGenerator.length}</span>
                        <Button type="button" size="icon" variant="secondary"
                                onclick={() => handleGeneratePassword()}>
                            <RefreshCwIcon />
                        </Button>
                        <Button
                            type="button"
                            size="icon"
                            variant="secondary"
                            onclick={() => copyToClipboard(editKeyDialog.state.passwordPassword)}
                        >
                            <CopyIcon />
                        </Button>
                    </Form.InputBlock>

                    <!-- Password: Use Capital Letters -->
                    <Form.InputBlock class="flex flex-row">
                        <Label for="edit-use-capital-letters" class="grow">Use capital letters (A-Z)</Label>
                        <Checkbox id="edit-use-capital-letters" bind:checked={passwordGenerator.useUppercase}
                                  onCheckedChange={handleGeneratePassword} />
                    </Form.InputBlock>

                    <!-- Password: Use Digits -->
                    <Form.InputBlock class="flex flex-row">
                        <Label for="edit-use-digits" class="grow">Use digits (0-9)</Label>
                        <Checkbox id="edit-use-digits" bind:checked={passwordGenerator.useDigits}
                                  onCheckedChange={handleGeneratePassword} />
                    </Form.InputBlock>

                    <!-- Password: Use Symbols -->
                    <Form.InputBlock class="flex flex-row">
                        <Label for="edit-use-symbols" class="grow">Use symbols (@!$%&*)</Label>
                        <Checkbox
                            id="edit-use-symbols"
                            bind:checked={passwordGenerator.useSymbols}
                            onCheckedChange={handleGeneratePassword}
                        />
                    </Form.InputBlock>

                    <!-- Bank Account -->
                {:else if editKeyDialog.state.type === 'bank_account'}
                    <!-- Bank Account: Bank Name -->
                    <Form.InputBlock>
                        <Label for="edit-bank-account-bank-name">Bank Name</Label>
                        <Input
                            bind:value={editKeyDialog.state.bankAccountBankName}
                            id="edit-bank-account-bank-name"
                            placeholder="First National Bank"
                        />
                    </Form.InputBlock>

                    <!-- Bank Account: Account Number -->
                    <Form.InputBlock>
                        <Label for="edit-bank-account-account-number">Account Number</Label>
                        <Input bind:value={editKeyDialog.state.bankAccountAccountNumber}
                               id="edit-bank-account-account-number"
                               placeholder="••••••••" />
                    </Form.InputBlock>

                    <!-- Bank Account: Routing Number -->
                    <Form.InputBlock>
                        <Label for="edit-bank-account-routing-number">Routing Number</Label>
                        <Input bind:value={editKeyDialog.state.bankAccountRoutingNumber}
                               id="edit-bank-account-routing-number"
                               placeholder="••••••••" />
                    </Form.InputBlock>

                    <!-- Bank Account: Account Type -->
                    <Form.InputBlock>
                        <Label for="edit-bank-account-account-type">Account Type</Label>
                        <Input
                            bind:value={editKeyDialog.state.bankAccountAccountType}
                            id="edit-bank-account-account-type"
                            placeholder="Checking / Savings"
                        />
                    </Form.InputBlock>

                    <!-- Credit Card -->
                {:else if editKeyDialog.state.type === 'credit_card'}
                    <!-- Credit Card: Cardholder Name -->
                    <Form.InputBlock>
                        <Label for="edit-credit-card-cardholder-name">Cardholder Name</Label>
                        <Input
                            bind:value={editKeyDialog.state.creditCardCardholderName}
                            id="edit-credit-card-cardholder-name"
                            placeholder="Jane Doe"
                        />
                    </Form.InputBlock>

                    <!-- Credit Card: Card Number -->
                    <Form.InputBlock>
                        <Label for="edit-credit-card-number">Card Number</Label>
                        <Input bind:value={editKeyDialog.state.creditCardNumber} id="edit-credit-card-number"
                               placeholder="•••• •••• •••• ••••" />
                    </Form.InputBlock>

                    <!-- Credit Card: Expiry -->
                    <Form.InputBlock class="grid grid-cols-2 gap-4">

                        <!-- Credit Card: Expiry Month -->
                        <Form.InputBlock>
                            <Label for="edit-credit-card-expiry-month">Expiry Month</Label>
                            <Input bind:value={editKeyDialog.state.creditCardExpiryMonth}
                                   id="edit-credit-card-expiry-month"
                                   placeholder="MM" />
                        </Form.InputBlock>

                        <!-- Credit Card: Expiry Year -->
                        <Form.InputBlock>
                            <Label for="edit-credit-card-expiry-year">Expiry Year</Label>
                            <Input bind:value={editKeyDialog.state.creditCardExpiryYear}
                                   id="edit-credit-card-expiry-year"
                                   placeholder="YYYY" />
                        </Form.InputBlock>
                    </Form.InputBlock>

                    <!-- Credit Card: CVV -->
                    <Form.InputBlock>
                        <Label for="edit-credit-card-cvv">CVV</Label>
                        <Input bind:value={editKeyDialog.state.creditCardCvv} id="edit-credit-card-cvv"
                               placeholder="•••" />
                    </Form.InputBlock>

                    <!-- Credit Card: Billing Address -->
                    <Form.InputBlock>
                        <Label for="edit-credit-card-billing-address">Billing Address</Label>
                        <Textarea
                            bind:value={editKeyDialog.state.creditCardBillingAddress}
                            id="edit-credit-card-billing-address"
                            placeholder="123 Main St…"
                            rows={3}
                        />
                    </Form.InputBlock>

                    <!-- Crypto Wallet -->
                {:else if editKeyDialog.state.type === 'crypto_wallet'}
                    <!-- Crypto Wallet: Wallet Address -->
                    <Form.InputBlock>
                        <Label for="edit-crypto-wallet-wallet-address">Wallet Address</Label>
                        <Input bind:value={editKeyDialog.state.cryptoWalletWalletAddress}
                               id="edit-crypto-wallet-wallet-address"
                               placeholder="0x…" />
                    </Form.InputBlock>

                    <!-- Crypto Wallet: Seed Phrase -->
                    <Form.InputBlock>
                        <Label for="edit-crypto-wallet-seed-phrase">Seed Phrase</Label>
                        <Textarea
                            bind:value={editKeyDialog.state.cryptoWalletSeedPhrase}
                            id="edit-crypto-wallet-seed-phrase"
                            placeholder="word1 word2 word3…"
                            rows={3}
                        />
                    </Form.InputBlock>

                    <!-- Crypto Wallet: Private Key -->
                    <Form.InputBlock>
                        <Label for="edit-crypto-wallet-private-key">Private Key</Label>
                        <Textarea
                            bind:value={editKeyDialog.state.cryptoWalletPrivateKey}
                            id="edit-crypto-wallet-private-key"
                            placeholder="Private key…"
                            rows={3}
                        />
                    </Form.InputBlock>

                    <!-- Recovery Codes -->
                {:else if editKeyDialog.state.type === 'recovery_codes'}

                    <!-- Recovery Codes: Codes -->
                    <Form.InputBlock>
                        <Label for="edit-recovery-codes-codes">Recovery Codes</Label>
                        <Textarea
                            bind:value={editKeyDialog.state.recoveryCodesCodes}
                            id="edit-recovery-codes-codes"
                            placeholder="One code per line…"
                            rows={6}
                        />
                    </Form.InputBlock>

                    <!-- API Key -->
                {:else if editKeyDialog.state.type === 'api_key'}
                    <!-- API Key: API Key -->
                    <Form.InputBlock>
                        <Label for="edit-api-key-key">API Key</Label>
                        <Input bind:value={editKeyDialog.state.apiKeyKey} id="edit-api-key-key" placeholder="sk-…" />
                    </Form.InputBlock>

                    <!-- API Key: URL -->
                    <Form.InputBlock>
                        <Label for="edit-api-key-url">URL</Label>
                        <Input bind:value={editKeyDialog.state.apiKeyUrl} id="edit-api-key-url"
                               placeholder="https://api.example.com" />
                    </Form.InputBlock>

                    <!-- SSH Key -->
                {:else if editKeyDialog.state.type === 'ssh_key'}
                    <!-- SSH Key: Public Key -->
                    <Form.InputBlock>
                        <Label for="edit-ssh-key-public-key">Public Key</Label>
                        <Textarea
                            bind:value={editKeyDialog.state.sshKeyPublicKey}
                            id="edit-ssh-key-public-key"
                            placeholder="ssh-rsa AAAA…"
                            rows={4}
                        />
                    </Form.InputBlock>

                    <!-- SSH Key: Private Key -->
                    <Form.InputBlock>
                        <Label for="edit-ssh-key-private-key">Private Key</Label>
                        <Textarea
                            bind:value={editKeyDialog.state.sshKeyPrivateKey}
                            id="edit-ssh-key-private-key"
                            placeholder="-----BEGIN OPENSSH PRIVATE KEY-----…"
                            rows={6}
                        />
                    </Form.InputBlock>

                    <!-- Database Credential -->
                {:else if editKeyDialog.state.type === 'database_credential'}

                    <!-- Database Credential: Host / Port -->
                    <Form.InputBlock class="grid grid-cols-2 gap-4">

                        <!-- Database Credential: Host -->
                        <Form.InputBlock>
                            <Label for="edit-database-credential-host">Host</Label>
                            <Input bind:value={editKeyDialog.state.databaseCredentialHost}
                                   id="edit-database-credential-host"
                                   placeholder="localhost" />
                        </Form.InputBlock>

                        <!-- Database Credential: Port -->
                        <Form.InputBlock>
                            <Label for="edit-database-credential-port">Port</Label>
                            <Input bind:value={editKeyDialog.state.databaseCredentialPort}
                                   id="edit-database-credential-port"
                                   placeholder="5432" />
                        </Form.InputBlock>
                    </Form.InputBlock>

                    <!-- Database Credential: Database Name -->
                    <Form.InputBlock>
                        <Label for="edit-database-credential-database-name">Database Name</Label>
                        <Input
                            bind:value={editKeyDialog.state.databaseCredentialDatabaseName}
                            id="edit-database-credential-database-name"
                            placeholder="mydb"
                        />
                    </Form.InputBlock>

                    <!-- Database Credential: Username -->
                    <Form.InputBlock>
                        <Label for="edit-database-credential-user">Username</Label>
                        <Input bind:value={editKeyDialog.state.databaseCredentialUser}
                               id="edit-database-credential-user"
                               placeholder="admin" />
                    </Form.InputBlock>

                    <!-- Database Credential: Password -->
                    <Form.InputBlock>
                        <Label for="edit-database-credential-password">Password</Label>
                        <Input bind:value={editKeyDialog.state.databaseCredentialPassword}
                               id="edit-database-credential-password"
                               placeholder="Password" />
                    </Form.InputBlock>

                    <!-- License Key -->
                {:else if editKeyDialog.state.type === 'license_key'}
                    <!-- License Key: Owner Email -->
                    <Form.InputBlock>
                        <Label for="edit-license-key-owner-email">Owner Email</Label>
                        <Input
                            bind:value={editKeyDialog.state.licenseKeyOwnerEmail}
                            id="edit-license-key-owner-email"
                            type="email"
                            placeholder="user@example.com"
                        />
                    </Form.InputBlock>

                    <!-- License Key: License File -->
                    <Form.InputBlock>
                        <Label for="edit-license-key-file">License File</Label>
                        <input
                            id="edit-license-key-file"
                            type="file"
                            class=" file:mr-4 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1 file: file:font-medium hover:file:bg-primary/20 cursor-pointer"
                            onchange={(e) => handleFileUpload(e, editKeyDialog)}
                        />
                    </Form.InputBlock>
                {/if}

                <!-- Notes -->
                <Form.InputBlock>
                    <Label for="edit-notes">Notes</Label>
                    <Textarea bind:value={editKeyDialog.state.notes} id="edit-notes" placeholder="Additional notes…"
                              rows={2} />
                </Form.InputBlock>
            </Dialog.Body>

            <Dialog.Footer>

                <!-- Save -->
                <Button onclick={() => updateKey()}>Save</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Key -->
    <Dialog.Root bind:open={deleteKeyDialog.isOpen}>
        <Dialog.Content withLoading>
            <Dialog.Header>
                <Dialog.Title>Delete "{deleteKeyDialog.target?.name}"?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>

                <!-- Delete -->
                <Button variant="destructive" autofocus onclick={() => deleteKey()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Multiple Keys -->
    <Dialog.Root bind:open={deleteMultipleKeysDialog.isOpen}>
        <Dialog.Content withLoading>
            <Dialog.Header>
                <Dialog.Title>Delete {$selected.size} Keys?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>

                <!-- Delete -->
                <Button variant="destructive" autofocus onclick={() => deleteMultipleKeys()}>
                    Delete {$selected.size} Keys
                </Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
{/if}
