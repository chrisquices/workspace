import {createApp, reactive} from 'vue';
import DownloadButton from '../components/media/DownloadButton.vue';
import styles from '../../css/media-controls.css?inline';

export function renderMediaDownloadButton(root, onDownload, label = 'Download media · Highest quality') {
    const state = reactive({processing: false, outcome: '', status: label});
    const style = document.createElement('style');
    const container = document.createElement('div');
    // Theme defaults belong to the shadow host; the wrapper selects the workspace palette.
    style.textContent = styles.replaceAll(':root', ':host');
    container.dataset.theme = 'theia-noir';
    root.append(style, container);

    const app = createApp(DownloadButton, {state, onDownload});
    app.mount(container);

    return {state, destroy: () => app.unmount()};
}
