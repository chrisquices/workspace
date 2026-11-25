import {watchDownloadVisibility} from './site-settings.js';
import {createTikTokDownloadButtons} from '../services/tiktok-service.js';
import {renderMediaDownloadButton} from './media-control.js';

createTikTokDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility('tiktok', 'blackbox-video-download');
