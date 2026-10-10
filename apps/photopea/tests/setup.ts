import type { Canvas } from '@napi-rs/canvas';
import { createCanvas, ImageData, DOMMatrix, DOMPoint } from '@napi-rs/canvas';
import { vi } from 'vitest';
const bitmaps = new WeakMap<HTMLCanvasElement, Canvas>();

for (const dimension of ['width', 'height'] as const) {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, dimension)!;
    Object.defineProperty(HTMLCanvasElement.prototype, dimension, {
        ...descriptor,
        set(this: HTMLCanvasElement, value: number) {
            descriptor.set!.call(this, value);
            const bitmap = bitmaps.get(this);

            if (bitmap) {

                // Browsers reset pixels and context state even when the size is unchanged.
                bitmap[dimension] = Math.max(1, this[dimension]);
            }
        }
    });
}

function backing(element: HTMLCanvasElement) {
    let bitmap = bitmaps.get(element);

    if (!bitmap) {
        bitmap = createCanvas(Math.max(1, element.width), Math.max(1, element.height));
        bitmaps.set(element, bitmap);
    }
    if (bitmap.width !== Math.max(1, element.width)) {
        bitmap.width = Math.max(1, element.width);
    }
    if (bitmap.height !== Math.max(1, element.height)) {
        bitmap.height = Math.max(1, element.height);
    }

    return bitmap;
}
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: function(this: HTMLCanvasElement, type: string) {
        if (type !== '2d') {
            return null;
        }

        const context = backing(this).getContext('2d');

        return new Proxy(context, {
            get(target, key) {
                if (key === 'drawImage') {
                    return (source: any, ...args: number[]) => (target.drawImage as any)(source instanceof HTMLCanvasElement ? backing(source) : source, ...args);
                }
                if (key === 'createPattern') {
                    return (source: any, repetition: string) => target.createPattern(source instanceof HTMLCanvasElement ? backing(source) : source, repetition as any);
                }

                const value = Reflect.get(target, key, target);

                return typeof value === 'function' ? value.bind(target) : value;
            }, set(target, key, value) {
                Reflect.set(target, key, value, target);

                return true;
            }
        });
    }
});
Object.defineProperty(HTMLCanvasElement.prototype, 'toDataURL', {
    value: function(this: HTMLCanvasElement) {
        return backing(this).toDataURL('image/png');
    }
});
Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    value: function(this: HTMLCanvasElement, callback: (blob: Blob) => void, type = 'image/png', quality = 0.92) {
        const bytes = type === 'image/png' ? backing(this).toBuffer(type) : backing(this).toBuffer(type as 'image/jpeg' | 'image/webp', Math.round(quality * 100));
        callback(new Blob([bytes as unknown as BlobPart], { type }));
    }
});
vi.stubGlobal('ImageData', ImageData);
vi.stubGlobal('DOMMatrix', DOMMatrix);
vi.stubGlobal('DOMPoint', DOMPoint);
vi.stubGlobal('ResizeObserver', class {
    observe() { }
    unobserve() { }
    disconnect() { }
});
Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { value() { } });
Object.defineProperty(HTMLElement.prototype, 'releasePointerCapture', { value() { } });
Object.defineProperty(HTMLElement.prototype, 'hasPointerCapture', {
    value() {
        return false;
    }
});
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { value() { } });
window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() { }, removeEventListener() { } }));
vi.stubGlobal('IntersectionObserver', class {
    observe() { }
    unobserve() { }
    disconnect() { }
});
