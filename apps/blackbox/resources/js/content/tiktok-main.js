import {createTikTokPageObserver} from '../services/tiktok-service.js';
import {installFeedPage} from '../services/feed-page-service.js';

installFeedPage('tiktok');
createTikTokPageObserver();
