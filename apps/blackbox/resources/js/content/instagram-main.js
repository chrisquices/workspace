import {createInstagramPageObserver} from '../services/instagram-service.js';
import {installFeedPage} from '../services/feed-page-service.js';

installFeedPage('instagram');
createInstagramPageObserver();
