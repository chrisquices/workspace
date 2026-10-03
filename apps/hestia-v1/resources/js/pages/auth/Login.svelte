<script lang="ts">
    import { useForm } from '@inertiajs/svelte';

    import AuthLayout from '@/layouts/AuthLayout.svelte';

    import { Button } from '@/components/ui/button';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';


    import { store } from '@/actions/App/Http/Controllers/Auth/LoginController';

    const form = useForm({
        email: 'chrisquices@gmail.com',
        password: 'password',
    });

    function submit(e: Event) {
        e.preventDefault();
        $form.submit(store());
    }
</script>

<!-- PAGE CONTENT -->
<AuthLayout>
    <main class="h-screen w-screen overflow-hidden mx-auto !text-xs">
        <div class="flex items-center mx-auto justify-center p-4 h-screen pb-24">
            <div class="w-full max-w-md">
                <!-- Login card -->
                <div class="bg-card/70 rounded-4xl shadow-xl p-12">
                    <form onsubmit={submit} class="space-y-8">
                        <p class="text-center text-base text-text-muted tracking-widest">HESTIA</p>

                        <div class="flex flex-col space-y-4">
                            <Label for="email">Email</Label>
                            <Input id="email" name="email" type="text" bind:value={$form.email} required placeholder="Enter your email" />
                            {#if $form.errors.email}
                                <p class="text-destructive text-xs">{$form.errors.email}</p>
                            {/if}
                        </div>

                        <div class="flex flex-col space-y-4">
                            <Label for="password">Password</Label>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                bind:value={$form.password}
                                required
                                placeholder="Enter your password"
                            />
                            {#if $form.errors.password}
                                <p class="text-destructive text-xs">{$form.errors.password}</p>
                            {/if}
                        </div>

                        {#if $form.errors.email}
                            <p class="text-destructive text-xs">{$form.errors.email}</p>
                        {/if}

                        <Button type="submit" disabled={$form.processing} class="w-full flex items-center justify-center">Sign In</Button>
                    </form>
                </div>
            </div>
        </div>
    </main>
</AuthLayout>
