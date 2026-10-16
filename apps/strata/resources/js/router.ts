import type {Component} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';

const componentPages = import.meta.glob<{default: Component}>('./pages/components/*.vue');

export const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: '/',
            component: function () {
 return import('@/pages/index/Index.vue'); 
},
            meta: {title: 'Strata UI'},
        },
        {path: '/components', redirect: '/components/button'},
        ...Object.entries(componentPages).map(function ([file, component]) {
            const name = file.slice(file.lastIndexOf('/') + 1, -4);
            const slug = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2').toLowerCase();

            return {path: `/components/${slug}`, component: component, meta: {title: `${name} — Strata UI`}};
        }),
        {
            path: '/engines/music-player',
            component: function () {
 return import('@/pages/engines/MusicPlayer.vue'); 
},
            meta: {title: 'Music Player — Strata UI'},
        },
        {
            path: '/engines/virtualize',
            component: function () {
 return import('@/pages/engines/Virtualize.vue'); 
},
            meta: {title: 'Virtualize — Strata UI'},
        },
        {
            path: '/engines/:engine',
            component: function () {
 return import('@/pages/Unavailable.vue'); 
},
            meta: {title: 'Demo unavailable — Strata UI', engine: true},
        },
        {
            path: '/:pathMatch(.*)*',
            component: function () {
 return import('@/pages/Unavailable.vue'); 
},
            meta: {title: 'Page not found — Strata UI'},
        },
    ],
    scrollBehavior() {
 return {top: 0}; 
},
});

router.afterEach(function (to) {
    document.title = typeof to.meta.title === 'string' ? to.meta.title : 'Strata UI';
});
