import {reactive} from 'vue';
import DownloadButton from '../components/media/DownloadButton.vue';
import styles from '../../css/media-controls.css?inline';
import {mountPageControl} from './page-control.js';

export function renderMediaDownloadButton(root, onDownload, label = 'Download media · Highest quality') {
    const state = reactive({processing: false, outcome: '', status: label});
    const destroy = mountPageControl(root, DownloadButton, {state, onDownload}, styles);

    return {state, destroy};
}
