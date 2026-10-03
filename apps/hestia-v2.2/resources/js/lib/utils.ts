import { page } from '@inertiajs/svelte';
import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { MediaQuery } from 'svelte/reactivity';
import { toast } from 'svelte-sonner';
import { twMerge } from 'tailwind-merge';

export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & {
    ref?: U | null;
};

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

// Is Mobile
const DEFAULT_MOBILE_BREAKPOINT = 768;

export class isMobile extends MediaQuery {
    constructor(breakpoint: number = DEFAULT_MOBILE_BREAKPOINT) {
        super(`max-width: ${breakpoint - 1}px`);
    }
}

export function csrfToken(): string {
    return (page.props.csrf_token as string) ?? '';
}

export async function copyToClipboard(text: string) {
    try {
        await navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard');
    } catch {
        toast.error('Failed to copy to clipboard');
    }
}
