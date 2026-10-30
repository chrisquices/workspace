<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { accessibility, cookies, privacy, terms } from '@/actions/App/Http/Controllers/LegalController';

defineProps<{
    heading: string;
    summary: string;
    sections: { id: string; label: string }[];
}>();

const policies = [
    { label: 'Privacy Policy', route: privacy() },
    { label: 'Terms of Service', route: terms() },
    { label: 'Cookie Policy', route: cookies() },
    { label: 'Accessibility', route: accessibility() },
];
</script>

<template>
    <main id="main-content" class="public-container legal-page">
        <Head>
            <title>{{ heading }}</title>
            <meta name="description" :content="summary" />
            <meta name="robots" content="noindex" />
        </Head>

        <header class="legal-heading">
            <p class="public-eyebrow">Pragma policies</p>
            <h1>{{ heading }}</h1>
            <p class="public-copy">{{ summary }}</p>
            <p class="legal-date">Draft updated <time datetime="2026-10-13">October 13, 2026</time></p>
        </header>

        <aside class="legal-draft">
            <p><strong>Draft for review.</strong> These pages describe Pragma’s planned service. Company details remain to be completed. Unresolved choices are marked “Undecided,” and facts that still need checking are marked “Verification pending.” The deployed service and required disclosures must be verified before these drafts become final policies.</p>
        </aside>

        <div class="legal-grid">
            <aside class="legal-sidebar">
                <nav class="legal-navigation">
                    <h2>Policies</h2>
                    <Link v-for="policy in policies" :key="policy.label" :href="policy.route" :class="['legal-policy-link', { 'is-current': policy.label === heading }]">
                        {{ policy.label }}
                        <span v-if="policy.label === heading" class="sr-only">(current page)</span>
                    </Link>
                </nav>

                <nav class="legal-navigation legal-contents">
                    <h2>On this page</h2>
                    <a v-for="section in sections" :key="section.id" :href="`#${section.id}`">{{ section.label }}</a>
                </nav>
            </aside>

            <article class="legal-article">
                <slot />
                <a href="#main-content" class="legal-back-to-top">Back to top ↑</a>
            </article>
        </div>
    </main>
</template>

<style scoped>
.legal-page {
    padding-block: 4.5rem 6rem;
}

.legal-heading {
    display: grid;
    gap: 1.4rem;
    max-width: 48rem;
}

.legal-heading h1 {
    font-size: clamp(2.5rem, 5vw, 4.25rem);
    font-weight: 500;
    line-height: 1.1;
    letter-spacing: -0.055em;
    overflow-wrap: anywhere;
}

.legal-heading .public-copy {
    max-width: 40rem;
}

.legal-date {
    color: var(--foreground-muted);
    font-size: 0.8rem;
}

.legal-draft {
    margin-block: 2.5rem 3.5rem;
    border: 1px solid var(--border);
    border-inline-start: 3px solid var(--primary);
    border-radius: var(--radius);
    padding: 1rem 1.25rem;
    background: var(--surface);
    color: var(--foreground-muted);
    font-size: 0.85rem;
    line-height: 1.8;
}

.legal-draft strong {
    color: var(--foreground);
    font-weight: 600;
}

.legal-grid {
    display: grid;
    grid-template-columns: 14rem minmax(0, 44rem);
    align-items: start;
    gap: clamp(2.5rem, 6vw, 6rem);
}

.legal-sidebar {
    position: sticky;
    top: 8rem;
    display: grid;
    gap: 2.5rem;
    max-height: calc(100svh - 10rem);
    overflow-y: auto;
    padding: 0.5rem;
    margin: -0.5rem;
}

.legal-navigation {
    display: grid;
    gap: 0.85rem;
    font-size: 0.85rem;
    line-height: 1.5;
}

.legal-navigation h2 {
    margin-bottom: 0.35rem;
    color: var(--foreground);
    font-size: 0.75rem;
    font-weight: 600;
}

.legal-navigation a {
    color: var(--foreground-muted);
    text-decoration: none;
}

.legal-navigation a:hover,
.legal-navigation .is-current {
    color: var(--primary);
}

.legal-navigation .is-current {
    font-weight: 600;
}

.legal-article {
    min-width: 0;
    color: var(--foreground-muted);
    font-size: 0.95rem;
    line-height: 1.9;
    overflow-wrap: anywhere;
}

.legal-article :deep(section) {
    display: grid;
    gap: 1rem;
}

.legal-article :deep(section + section) {
    border-top: 1px solid var(--border-faint);
    margin-top: 2.5rem;
    padding-top: 2.5rem;
}

.legal-article :deep(h2) {
    color: var(--foreground);
    font-size: 1.45rem;
    font-weight: 550;
    line-height: 1.4;
    letter-spacing: -0.025em;
}

.legal-article :deep(h3),
.legal-article :deep(strong),
.legal-article :deep(dt) {
    color: var(--foreground);
    font-weight: 600;
}

.legal-article :deep(ul),
.legal-article :deep(ol) {
    display: grid;
    gap: 0.6rem;
    padding-left: 1.3rem;
    list-style: disc;
}

.legal-article :deep(li::marker) {
    color: var(--primary);
}

.legal-article :deep(a) {
    color: var(--primary);
    text-decoration: underline;
}

.legal-article :deep(a:hover) {
    color: var(--foreground);
}

.legal-article :deep(dl) {
    display: grid;
    gap: 1.25rem;
}

.legal-article :deep(dd) {
    margin-top: 0.25rem;
}

.legal-article :deep(.legal-pending) {
    border-left: 2px solid var(--border);
    padding-left: 1rem;
    font-size: 0.85rem;
}

.legal-back-to-top {
    display: inline-flex;
    margin-top: 3rem;
    font-size: 0.85rem;
}

@media (max-width: 1000px) {
    .legal-sidebar {
        position: static;
        max-height: none;
    }
}

@media (max-width: 800px) {
    .legal-page {
        padding-block: 3rem 4rem;
    }

    .legal-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .legal-sidebar {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 2rem;
        border-bottom: 1px solid var(--border);
        padding-bottom: 2rem;
    }
}

@media (max-width: 400px) {
    .legal-sidebar {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media print {
    .legal-sidebar,
    .legal-back-to-top {
        display: none;
    }

    .legal-grid {
        display: block;
    }
}
</style>
