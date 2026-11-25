import {createFacebookPageObserver} from '../services/facebook-service.js';
import {installFeedPage} from '../services/feed-page-service.js';

installFeedPage('facebook');
createFacebookPageObserver();
