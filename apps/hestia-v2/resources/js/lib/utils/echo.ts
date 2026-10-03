import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error
export function createEcho(): Echo {
    (window as unknown as Window & { Pusher: typeof Pusher }).Pusher = Pusher;

    Pusher.logToConsole = true;

    return new Echo({
        broadcaster: 'reverb',
        key: import.meta.env.VITE_REVERB_APP_KEY,
        wsHost: import.meta.env.VITE_REVERB_HOST,
        wsPort: Number(import.meta.env.VITE_REVERB_PORT) || 80,
        wssPort: Number(import.meta.env.VITE_REVERB_PORT) || 443,
        forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'https') === 'https',
        enabledTransports: ['ws', 'wss'],
    });
}
