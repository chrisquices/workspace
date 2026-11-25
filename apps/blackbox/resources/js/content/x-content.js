import {watchDownloadVisibility} from './site-settings.js';
import {createXDownloadButtons} from '../services/x-service.js';
import {renderMediaDownloadButton} from './media-control.js';

createXDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility('x', 'blackbox-media-download');
