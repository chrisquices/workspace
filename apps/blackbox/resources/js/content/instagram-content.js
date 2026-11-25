import {watchDownloadVisibility} from './site-settings.js';
import {createInstagramDownloadButtons} from '../services/instagram-service.js';
import {renderMediaDownloadButton} from './media-control.js';

createInstagramDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility('instagram', 'blackbox-media-download');
