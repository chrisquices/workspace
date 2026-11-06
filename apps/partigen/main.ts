import {createApp} from 'vue';
import Studio from '#partigen/Studio.vue';

const app = createApp(Studio);
app.mount('#studio');
import.meta.hot?.dispose(function () {app.unmount();});
