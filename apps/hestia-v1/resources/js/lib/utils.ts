import { page } from '@inertiajs/svelte';
import { clsx } from 'clsx';
import { get } from 'svelte/store';
import { toast } from 'svelte-sonner';
import { twMerge } from 'tailwind-merge';

import type { LinkComponentBaseProps } from '@inertiajs/core';
import type { ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function toUrl(
    href: NonNullable<LinkComponentBaseProps['href']>,
): string {
    return typeof href === 'string' ? href : href.url;
}

export type WithoutChild<T> = T extends { child?: any } ? Omit<T, 'child'> : T;
export type WithoutChildren<T> = T extends { children?: any }
    ? Omit<T, 'children'>
    : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & {
    ref?: U | null;
};

export function isValidUrl(url: string): boolean {
    try {
        new URL(url.trim());
        return true;
    } catch {
        return false;
    }
}

export function isSystemJunkFile(name: string, size: number): boolean {
    const filename = name.toLowerCase();

    if (filename === '.ds_store') return true;

    if (filename === '.dsstore') return true;

    if (filename === '.localized') return true;

    // AppleDouble resource fork files: ._filename
    if (name.startsWith('._')) return true;

    // Finder "Icon\r" metadata file — size must be 0
    if (name === 'Icon\r' && size === 0) return true;

    return false;
}

export function csrfToken(): string {
    return (get(page).props.csrf_token as string) ?? '';
}

export async function copyToClipboard(text: string) {
    try {
        await navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard');
    } catch {
        toast.error('Failed to copy to clipboard');
    }
}
