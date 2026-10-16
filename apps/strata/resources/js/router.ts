import type {Component} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';

const pages = import.meta.glob<{default: Component}>([
    './pages/components/*.vue',
    './pages/engines/*.vue',
]);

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
        ...Object.entries(pages).map(function ([file, component]) {
            const section = file.split('/')[2];
            const name = file.slice(file.lastIndexOf('/') + 1, -4);
            const slug = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2').toLowerCase();

            return {path: `/${section}/${slug}`, component: component, meta: {title: `${name} — Strata UI`}};
        }),
        {
            path: '/:pathMatch(.*)*',
            component: function () {
 return import('@/pages/NotFound.vue'); 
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
