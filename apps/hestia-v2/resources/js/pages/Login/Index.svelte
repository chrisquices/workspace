<script lang="ts">
    void [Card];

    import { useForm } from '@inertiajs/svelte';
    import { store } from '@/actions/App/Http/Controllers/LoginController';
    import GuestLayout from '@/components/GuestLayout.svelte';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import type { LoginForm } from '@/lib/types/login';

    const form = useForm<LoginForm>({
        username: 'admin',
        password: 'password'
    });

    function submit() {
        form.submit(store());
    }
</script>

<GuestLayout>
    <div class="flex items-center mx-auto justify-center p-4 h-screen w-full">

        <!-- Login card -->
        <Card.Root class="w-full max-w-sm border-2 shadow-2xl">
            <Card.Header>
                <Card.Title class="w-full justify-center">Hestia</Card.Title>
            </Card.Header>
            <Card.Content class="py-0">
                <form onsubmit={submit}>
                    <div class="flex flex-col gap-6">

                        <!-- Username -->
                        <div class="grid gap-2">
                            <Label for="username">Username</Label>
                            <Input id="username" name="username" type="text" bind:value={form.username} required
                                   placeholder="Enter your username" />
                            {#if form.errors.username}
                                <p class="text-destructive">{form.errors.username}</p>
                            {/if}
                        </div>

                        <!-- Password -->
                        <div class="grid gap-2">
                            <div class="flex items-center">
                                <Label for="password">Password</Label>
                            </div>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                bind:value={form.password}
                                required
                                placeholder="Enter your password"
                            />
                            {#if form.errors.password}
                                <p class="text-destructive">{form.errors.password}</p>
                            {/if}
                        </div>

                        {#if form.errors.username}
                            <p class="text-destructive">{form.errors.username}</p>
                        {/if}
                    </div>
                </form>
            </Card.Content>
            <Card.Footer class="flex-col gap-2">
                <Button type="submit" class="w-full" onclick={() => submit()}>Login</Button>
            </Card.Footer>
        </Card.Root>
    </div>
</GuestLayout>

