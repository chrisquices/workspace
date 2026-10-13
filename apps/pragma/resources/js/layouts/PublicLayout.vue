<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { ArrowUpRight } from '@lucide/vue';
import { computed } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { index as home } from '@/actions/App/Http/Controllers/HomeController';
import { index as booking } from '@/actions/App/Http/Controllers/BookingController';
import { accessibility, cookies, privacy, terms } from '@/actions/App/Http/Controllers/LegalController';
import { create as login } from '@/actions/App/Http/Controllers/Auth/LoginController';
import { dashboard } from '@/routes';

const page = usePage();
const sectionLinkComponent = computed(function () {
    return page.component === 'Home/Index' ? 'a' : Link;
});
const sectionLinkBase = computed(function () {
    return page.component === 'Home/Index' ? '' : home().url;
});
const year = new Date().getFullYear();
const navigation = [
    { label: 'Your class', section: '#platform' },
    { label: 'What you can teach', section: '#languages' },
    { label: 'Session options', section: '#session-settings' },
];
</script>

<template>
    <div id="top" class="public-shell">
        <a href="#main-content" class="skip-link">Skip to content</a>

        <header class="public-header">
            <div class="public-container header-content">
                <Link :href="home()" class="brand">
                    <img src="/android-chrome-192x192.png" alt="" width="36" height="36" />
                    <span>Pragma</span>
                </Link>

                <nav class="header-navigation">
                    <component :is="sectionLinkComponent" v-for="item in navigation" :key="item.section" :href="`${sectionLinkBase}${item.section}`" class="navigation-link">
                        {{ item.label }}
                    </component>
                </nav>

                <div class="header-actions">
                    <Link :href="page.props.auth.user ? dashboard() : login()" class="account-link">
                        <span v-if="page.props.auth.user">Dashboard</span>
                        <span v-else>Sign in</span>
                    </Link>

                    <!-- Get a quote -->
                    <Button type="button" variant="primary" size="default" as-child class="header-quote">
                        <Link :href="booking()">
                            Get a quote
                            <ArrowUpRight class="size-4" />
                        </Link>
                    </Button>
                </div>
            </div>
        </header>

        <slot />

        <footer class="public-footer">
            <div class="public-container footer-content">
                <div class="footer-brand">
                    <Link :href="home()" class="brand">
                        <img src="/android-chrome-192x192.png" alt="" width="36" height="36" />
                    </Link>
                    <p>Programming classes with identical<br />environments in the browser.</p>
                </div>
                <nav class="footer-navigation">
                    <span class="footer-label">Explore</span>
                    <component :is="sectionLinkComponent" :href="`${sectionLinkBase}#platform`">Your class</component>
                    <component :is="sectionLinkComponent" :href="`${sectionLinkBase}#languages`">What you can teach</component>
                    <component :is="sectionLinkComponent" :href="`${sectionLinkBase}#session-settings`">Session options</component>
                </nav>
                <nav class="footer-navigation">
                    <span class="footer-label">Get started</span>
                    <Link :href="booking()">Get a quote <ArrowUpRight class="size-3.5" /></Link>
                    <component :is="sectionLinkComponent" :href="`${sectionLinkBase}#guest-access`">How students join</component>
                    <Link :href="page.props.auth.user ? dashboard() : login()">
                        <span v-if="page.props.auth.user">Open your dashboard</span>
                        <span v-else>Sign in to Pragma</span>
                    </Link>
                </nav>
            </div>
            <div class="public-container footer-bottom">
                <span>© {{ year }} Pragma</span>
                <nav class="footer-policies">
                    <Link :href="privacy()">Privacy Policy</Link>
                    <Link :href="terms()">Terms of Service</Link>
                    <Link :href="cookies()">Cookie Policy</Link>
                    <Link :href="accessibility()">Accessibility</Link>
                </nav>
                <span>For classrooms and colleges.</span>
            </div>
        </footer>
    </div>
</template>

<style scoped>
.public-shell {
    min-height: 100svh;
    overflow-x: clip;
    background: var(--background);
    color: var(--foreground);
    -webkit-font-smoothing: antialiased;
}

.public-shell :deep(.public-container) {
    width: min(100% - 5rem, 76rem);
    margin-inline: auto;
}

.public-shell :deep(.public-eyebrow) {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    font-family: var(--font-mono);
    font-size: 0.67rem;
    font-weight: 500;
    line-height: 1.6;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--primary);
}

.public-shell :deep(.public-heading) {
    font-size: clamp(2.2rem, 4.5vw, 3.8rem);
    font-weight: 500;
    line-height: 1.08;
    letter-spacing: -0.055em;
    text-wrap: balance;
}

.public-shell :deep(.public-copy) {
    color: var(--foreground-muted);
    font-size: 1rem;
    line-height: 1.8;
    text-wrap: pretty;
}

.public-shell :deep(.public-section) {
    padding-block: 6.5rem;
    scroll-margin-top: 7rem;
}

.public-shell :deep(.public-button) {
    gap: 1.5rem;
    min-height: 3.2rem;
    padding-inline: 1.5rem;
    border-radius: var(--radius);
    font-weight: 600;
}

.public-shell :deep(a) {
    text-underline-offset: 0.3em;
}

.public-shell :deep(a:focus-visible) {
    outline: 2px solid var(--ring);
    outline-offset: 5px;
}

.public-shell :deep([id]) {
    scroll-margin-top: 8rem;
}

.public-header {
    position: sticky;
    inset-block-start: 0;
    z-index: 40;
    border-bottom: 1px solid var(--border-faint);
    background: color-mix(in oklab, var(--background) 94%, transparent);
    backdrop-filter: blur(18px);
}

.header-content {
    display: flex;
    min-height: 5.5rem;
    align-items: center;
    justify-content: space-between;
    gap: 2rem;
}

.brand {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.65rem;
    font-size: 1.75rem;
    font-weight: 650;
    line-height: 1;
    letter-spacing: -0.07em;
}

.brand img {
    width: 2rem;
    height: 2rem;
    object-fit: contain;
}

.brand-period {
    color: var(--primary);
}

.header-navigation,
.header-actions {
    display: flex;
    align-items: center;
    gap: 1.75rem;
}

.navigation-link,
.account-link {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
    color: var(--foreground-muted);
    font-size: 0.82rem;
    white-space: nowrap;
    transition: color 150ms;
}

.navigation-link:hover,
.account-link:hover {
    color: var(--foreground);
}

.header-quote {
    min-height: 2.7rem;
    gap: 0.8rem;
    padding-inline: 1.1rem;
    font-size: 0.8rem;
}

.public-footer {
    border-top: 1px solid var(--border);
    padding-top: 4.5rem;
}

.footer-content {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr;
    gap: 3rem;
    padding-bottom: 4rem;
}

.footer-brand p {
    margin-top: 1.5rem;
    color: var(--foreground-muted);
    font-size: 0.9rem;
    line-height: 1.8;
}

.footer-navigation {
    display: flex;
    align-items: flex-start;
    flex-direction: column;
    gap: 0.85rem;
    font-size: 0.85rem;
}

.footer-navigation a {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--foreground-muted);
}

.footer-navigation a:hover {
    color: var(--primary);
}

.footer-label {
    margin-bottom: 0.4rem;
    color: var(--foreground);
    font-size: 0.75rem;
    font-weight: 600;
}

.footer-bottom {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 1rem;
    border-top: 1px solid var(--border-faint);
    padding-block: 1.5rem;
    color: var(--foreground-subtle);
    font-size: 0.7rem;
}

.footer-policies {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.25rem;
    color: var(--foreground-muted);
    font-size: 0.8rem;
}

.footer-policies a:hover {
    color: var(--primary);
}

.skip-link {
    position: fixed;
    top: -5rem;
    left: 1rem;
    z-index: 100;
    border-radius: var(--radius-sm);
    padding: 0.8rem 1rem;
    background: var(--primary);
    color: var(--primary-foreground);
}

.skip-link:focus {
    top: 1rem;
}

@media (max-width: 1000px) {
    .header-content {
        flex-wrap: wrap;
        gap: 0;
        padding-top: 1rem;
    }

    .header-navigation {
        order: 3;
        width: 100%;
        justify-content: center;
        gap: 2.25rem;
        padding-block: 0.2rem;
    }

    .header-actions {
        gap: 1.2rem;
    }
}

@media (max-width: 640px) {
    .public-shell :deep(.public-container) {
        width: calc(100% - 2.5rem);
    }

    .public-shell :deep(.public-section) {
        padding-block: 4rem;
    }

    .public-shell :deep([id]) {
        scroll-margin-top: 11rem;
    }

    .brand {
        gap: 0.4rem;
        font-size: 1.5rem;
    }

    .brand img {
        width: 1.8rem;
        height: 1.8rem;
    }

    .header-actions {
        gap: 0.8rem;
    }

    .header-quote {
        gap: 0.3rem;
        padding-inline: 0.7rem;
        font-size: 0.73rem;
    }

    .header-navigation {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        justify-items: center;
        gap: 0 0.75rem;
    }

    .navigation-link,
    .account-link {
        font-size: 0.73rem;
    }

    .footer-content {
        grid-template-columns: 1fr 1fr;
        gap: 2.5rem 1.5rem;
    }

    .footer-brand {
        grid-column: 1 / -1;
    }
}

@media (prefers-reduced-motion: no-preference) {
    :global(html:has(.public-shell)) {
        scroll-behavior: smooth;
    }
}

@media (prefers-reduced-motion: reduce) {
    .public-shell :deep(*),
    .public-shell :deep(*::before),
    .public-shell :deep(*::after) {
        animation: none !important;
        transition: none !important;
        scroll-behavior: auto !important;
    }
}
</style>
