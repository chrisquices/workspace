import {watchDownloadVisibility} from './site-settings.js';
import {createWhatsAppDownloadButtons} from '../services/whatsapp-service.js';
import {renderMediaDownloadButton} from './media-control.js';

createWhatsAppDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility('whatsapp', 'blackbox-media-download');
