import {watchDownloadVisibility} from './site-settings.js';
import {createFacebookDownloadButtons} from '../services/facebook-service.js';
import {renderMediaDownloadButton} from './media-control.js';

createFacebookDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility('facebook', 'blackbox-media-download');
