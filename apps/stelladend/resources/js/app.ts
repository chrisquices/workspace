import { createInertiaApp } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import GuestLayout from '@/layouts/GuestLayout.vue';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
  title: (title) => (title ? `${title} - ${appName}` : appName),
  layout: (name) => {
    if (name.startsWith('auth/')) {
      return GuestLayout;
    }

    if (name.startsWith('home/')) {
      return null;
    }

    return AppLayout;
  },
  progress: {
    color: '#4B5563'
  }
});
