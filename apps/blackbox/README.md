# Blackbox

Blackbox is a Chrome Manifest V3 extension for changing how individual websites look and behave. A change can remove an HTML element, replace a built-in control, change what a click does, or add an overlay, tool, or workflow. Some features work entirely inside the website. Blackbox also provides a site-aware side panel and a new-tab page for standalone features such as Feed and ComfyUI.

## Each website owns its behavior

Start in the files named for the website you are changing. The directories group files by what they do, and the filenames identify which site owns them. Keep each site's selectors, page observations, DOM changes, and feature decisions together in that site's implementation. A setting that controls whether an Instagram element is visible belongs in the Instagram integration. A similar setting for Facebook belongs in Facebook's files. Both can reuse a workspace button or a download helper.

| Where the change belongs | Where to start |
| --- | --- |
| Inside a website | Find the site's URL match and content script in `public/manifest.json`. Follow its entry in `resources/js/content/` to the site service in `resources/js/services/`. Instagram, for example, has `instagram-main.js`, `instagram-content.js`, and `instagram-service.js`. |
| In the side panel for the active tab | `App.vue` selects the site's Vue page. Put controls in that page under `resources/js/pages/` and site-specific components under `resources/js/components/` as needed. |
| In a standalone new-tab workflow | `resources/js/pages/NewTab.vue` owns navigation. Feed and ComfyUI have their own pages, services, and storage. |
| In the extension background | `background.js` registers handlers for downloads, alarms, and other background work. Keep the implementation in the service that owns the feature. |

## Site settings

**Always label visibility switches `Show <feature>`.** Use positive names such as `showComments` for setting keys and Boolean state throughout Blackbox code. On and `true` mean the feature is visible. Off and `false` mean it is absent. Use open and close for menu and dialog actions.

Give each site feature a persistent switch in its side panel. Register the label and default in `config/site-settings.js`, render the shared UI kit switch, and apply the preference in the owning site’s implementation. Feed and ComfyUI expose their display settings in the new tab. A change takes effect in open pages and survives a restart.

## Developing a change

Read [the project instructions](AGENTS.md) and follow the existing feature from its entry point before editing. For UI, reuse the workspace UI kit, theme, and interaction engines where they fit. Follow the existing repositories in `resources/js/repositories/` for persistence and declare shared storage keys in `config/storage-keys.js`.

Review the interaction where the user will encounter it. A page edit should target the intended element on the intended site. A side-panel control should act on the matching tab. Run `npm run build` from `apps/blackbox` after each change set, including follow-up fixes. Chrome loads the unpacked extension from `dist/`.

## TikTok downloads

TikTok’s General tab includes a **Show download button** switch. Its page is `resources/js/pages/Tiktok.vue`, with HTTPS site detection for `tiktok.com` and its subdomains in `resources/js/services/tiktok-service.js`. The active website selects the matching panel automatically.

Click the sparkle icon at the bottom-right of a TikTok video. Each player gets its own overlay, including For You feeds, profile modals, and direct video pages. The control follows the player's ID as TikTok recycles videos. The extension and its workspace primary Button use the `theia-noir` theme, with Lucide's `Sparkles` icon from Esbelle. A shadow root keeps the control's styles separate from TikTok. Loading, success, and failure use icons with accessible status text and tooltips. Blackbox observes the video metadata TikTok already loads and reads embedded page JSON; it makes no additional API calls and uses no downloader packages or third-party services. It selects the highest-resolution playback stream exposed by the page, then the highest bitrate at that resolution. If a download fails, it tries the remaining playback addresses in descending quality, without repeating an address. It never uses TikTok's watermarked `downloadAddr` or alters video pixels. Availability is limited to the streams supplied to the web player, not an inaccessible original upload.

Downloads use `YYYY-MM-DD-username-videoId.mp4`, with the upload timestamp's UTC date and the original video ID. Chrome confirms download completion before the button reports success. If metadata is unavailable, reload the TikTok profile and open the video again. TikTok behavior lives in `resources/js/services/tiktok-service.js`, grouped into site detection, metadata, page observation, players, controls, and downloads. The two files in `resources/js/content` start the relevant part in Chrome's page and extension contexts; the isolated entry mounts `components/media/DownloadButton.vue`. Vite builds them as standalone classic scripts, with the control's CSS included in its bundle. Tests cover quality selection, filename metadata, feed downloads, and exclusion of watermarked download addresses. `/tests/tiktok.html` exercises feed, modal, and direct layouts, recycled players, and resizing using the production scripts and mocked downloads.

## X / Twitter downloads

X and Twitter use the same bottom-right sparkle button on each image or video, including Home feed posts and media opened in a viewer. Photos download with `name=orig`; videos and animated GIFs use the highest-resolution MP4 in X's own loaded metadata, with bitrate as the tiebreaker. If an address fails, Blackbox tries the next available quality; images fall back through the sizes listed in the post metadata. No extra API requests, downloader packages, or third-party services are used. The observer reads responses already requested by X, so reload X after enabling the extension.

Files use `YYYY-MM-DD-username-postId.ext`, based on the post's UTC date. Additional attachments append `-2`, `-3`, or `-4` to avoid collisions. Matching the media URL to its metadata keeps quoted-post media tied to its own author and date. Download completion and file checks are shared with TikTok. The X service is `resources/js/services/x-service.js`; its General side-panel page follows the existing module shell. `/tests/x.html` runs the production scripts against synthetic mixed-media posts and mocked downloads.

## Instagram downloads

Instagram uses the same themed sparkle button on each post image or video. Single posts and image, video, and mixed carousels use the same service in feeds, modals, and direct post pages. Each button belongs to its own slide, including when Instagram preloads neighboring slides or recycles a player. Files use `YYYY-MM-DD-username-shortcode.ext`, with the post's UTC date and the shortcode from its URL; later carousel attachments append `-2`, `-3`, and so on.

Blackbox selects the largest image candidate or video representation already supplied by Instagram, preserving signed CDN URLs. Higher-quality DASH video is combined locally with its supplied audio track, without re-encoding. Complete MP4s and lower-quality representations remain available as fallbacks, in descending quality. It observes loaded page JSON and the site's own media responses. It does not call Instagram APIs, fetch posts in the background, automatically advance carousels, repeat a failed media address, or reload Instagram. Downloads run one at a time and report success only after Chrome confirms completion. Media that Instagram has not supplied stays unavailable rather than downloading a thumbnail or the wrong slide. Updating Blackbox activates existing Instagram tabs without reloading them. The Instagram module follows the existing General page shell. `/tests/instagram.html` exercises all five media combinations across feed, modal, and direct layouts without making Instagram requests.

The hand-written MP4 assembler supports complete, unencrypted, single-period fragmented MP4 tracks from Instagram's DASH manifests. Unsupported layouts fall back to the supplied complete MP4s (often 720p), then other available qualities. Required audio must succeed before a DASH result is saved; silent originals remain supported. Chrome's offscreen document holds the combined file until download completion and then releases it. The only additional host permissions cover Instagram's media CDN domains. No packages or external downloader services are used. Quality fallback stops on cancellation, local file errors, or an explicit HTTP 429 from the track server.

## Facebook downloads

Facebook uses the same `theia-noir` primary sparkle button over photos and videos. It matches each displayed attachment to Facebook's already loaded metadata, including Home feed posts, photo viewers, reels, and direct media links. Each photo in a multi-image post keeps its own media ID. The Facebook side panel follows the same General/Settings module shell.

Downloads try the highest supplied resolution and bitrate first. Separate DASH video/audio tracks are combined locally without re-encoding; complete HD/SD files and other supplied qualities remain fallbacks. Meta CDN redirects are followed and the final media address and response completeness are checked. No extra Facebook API requests, dependencies, or downloader services are used. Live streams and encrypted DASH are unsupported.

Names use `YYYY-MM-DD-profile-mediaId.ext`, with the original upload date. Profiles without a public username use their numeric profile ID. If Facebook has not supplied the date or media details, open the original post rather than substituting a sharing date or downloading a neighboring attachment. `facebook-service.js` owns the module; Meta URL validation, DASH parsing, response parsing, and track fetching are shared with Instagram in `meta-media-service.js`.

## New-tab feed

New tabs open the local Feed page, using the workspace UI components and `theia-noir`. **Accounts** accepts one or several profile URLs from TikTok, Instagram, and Facebook, normalizes duplicates, and groups accounts by domain. Accounts can be added or removed; existing saved posts remain when an account is removed. **Check now** starts a scan, **Stop** cancels it, and **Clear Feed** stops scanning and deletes every saved preview and seen-post record while retaining the account list.

The background scheduler checks every 24 hours with Chrome alarms. New accounts receive an initial check. It opens one muted profile at a time, waits 10–14 seconds, scrolls one viewport every 6–9 seconds, and stops reading that account after at most 60 seconds. Instagram and Facebook use inactive tabs. TikTok defers loading its grid when the tab isn't visible, so it uses a selected tab in a temporary, unfocused window. The user's current tab and keyboard focus stay unchanged. This window may be visible behind other windows and closes after the scan. If the user focuses it or moves its tab elsewhere, scanning stops and leaves it open. It never opens individual posts or invokes a full-media downloader. Loaded grid thumbnails are saved individually, with pauses between images and 30–45 seconds between queue steps. Login challenges, unavailable accounts, and rate limits are skipped. A tab selected or navigated by the user is left open. Closing the new-tab page does not stop scheduled scanning; quitting Brave or sleeping the computer delays it.

The extension-local `blackbox-feed` IndexedDB database contains accounts, posts with thumbnail blobs, seen post IDs, and a revision used to reject writes after Clear Feed. Each post includes `creator`, `url`, `posted_at` (`YYYY-MM-DD` in UTC), and the original `thumbnailUrl`; the UI displays the local blob so expiring remote URLs do not break saved previews. Dates come from already loaded post metadata, or TikTok’s timestamp-bearing post ID. An unavailable date stays null and is shown explicitly rather than replaced with the scan date. Posts sort newest first, with unknown dates last. Clicking a card opens the original post normally. No external database, downloader service, or new dependency is used.

The queue and progress survive service-worker suspension. An interrupted account is skipped rather than repeatedly reloaded; remaining accounts continue on the next queue alarm. Chromium may throttle or freeze background tabs, so a scan can time out without new results. The current scan status and each account’s latest result remain visible. The scan is a bounded recent-post check, not a complete history import.

`feed-service.js` handles URLs and metadata, `feed-page-service.js` reads profile grids, `feed-scheduler-service.js` owns the durable queue, and `feed-repository.js` owns IndexedDB transactions. Existing site observers pass along metadata from requests the website already makes. `/tests/feed.html` is an isolated local UI/storage fixture; it does not open social websites. `tests/feed.test.js` covers validation, date handling, thumbnail-only downloads, scheduling, deduplication, timeouts, and cancellation.

## ChatGPT automation

The toolbar action opens Blackbox's reusable side panel. On `https://chatgpt.com`, it displays the ChatGPT page with General and Automate tabs. General controls visibility of the file library and prompt editor. Automate contains Files, a prompt textarea, Auto-restart and Auto-download switches that default to on, and Start/Stop controls. Every prompt edit and toggle change saves immediately to extension-local storage and restores after closing the panel, reloading the extension, or restarting the browser. Cleared prompts and disabled switches are saved too. Controls wait for stored values to load; storage failures preserve the draft and offer Retry. Tabs without a matching integration show the unsupported-page state.

Start sets the panel's `isProcessing` state and changes the primary Start button to a destructive Stop button with a spinner. The run stays active while switching between General and Automate. A run cancels when the side panel stops being visible, when you leave the ChatGPT page or switch conversations, or when you click Stop. Reopening the panel never resumes it automatically. Stop cancels future automation actions and pending downloads; an image generation already submitted to ChatGPT may continue there.

Each cycle waits a random 5–10 seconds, clicks **Edit message** on `conversation-turn-1`, waits a random 1–3 seconds, and clicks **Send** inside that same turn. The original prompt and attachments are preserved. The saved Blackbox prompt field is not substituted into this flow. If the first turn is not rendered, the flow stops with a message instead of selecting a later turn or the composer.

Start and restart use the same flow: an existing successful response is a valid starting point, and Start resends the first message without downloading the old result. “Worked for” in the current response marks generation complete, including when its reasoning details still contain Thinking/Analyzing. New images still finish loading and download before restarting when Auto-download is enabled. A completed “Worked for” response with no image also advances to the next cycle when Auto-restart is enabled.

After Send, the flow polls every 3 seconds for Thinking, Analyzing, image generation indicators, and the replacement response directly after the first message. Existing output and later turns are ignored. A new completed image must be stable across two polls. With Auto-download enabled, the flow waits 1–3 seconds, downloads the generated image to the browser's Downloads location, and waits for Chrome to confirm completion before scheduling the next cycle. Any response containing the word “sorry” (case-insensitive, including “We’re sorry” and “We’re so sorry”) fails once generation has ended; “sorry” alongside Thinking or another generation indicator keeps waiting and is not a failure yet. With Auto-restart enabled, a failed response retries the same first-message flow. With Auto-restart disabled, Start runs one cycle. Download failures and unexpected completed text responses stop with an error.

The live status names each button lookup and click, counts down each delay, numbers response checks, and reports detected generation activity and image progress when available. It explains why it is still waiting, when “sorry” becomes a failure, download progress, and the outcome before the next restart.

The `scripting` permission runs short DOM actions only in the selected ChatGPT document; there is no autonomous loop in a content script or background worker. The `downloads` permission provides completion tracking and cancellation. Timers and processing state belong to the side panel and are not saved in storage.

Files are stored as originals in extension-local IndexedDB, survive reopening the panel, and can be added using the file picker or by dropping them into Files. There are no application limits on type, count, or size, including empty files and duplicate filenames. The extension requests `unlimitedStorage`; available device storage and browser resource limits still apply. Supported images show thumbnails, and every file has a native file drag payload for dropping into ChatGPT (subject to ChatGPT's own upload rules).

The workspace context menu provides Copy and Delete. Copy places images on the clipboard as PNG and text files as plain text. Other formats are copied only when the browser supports their clipboard type; otherwise an error directs you to drag the original. Image conversion affects only the clipboard, never the stored file. Delete removes the original and its metadata from IndexedDB and releases the preview URL, with no trash or retained copy. Files are never uploaded automatically.

## Load in Chrome

In Chrome, open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select `apps/blackbox/dist`. Click Blackbox's toolbar action to open the side panel.

## Automatic extension reload

To refresh a particular test tab, run these commands from `apps/blackbox`:

```sh
node scripts/reload.js tab <tab-id> <exact-url>
node scripts/reload.js status
node scripts/reload.js tab off
```

The selected tab refreshes once after Blackbox connects with the completed build, with at least 30 seconds between refreshes. Selection also refreshes the tab once to clear old content scripts. If its URL changes, refreshing is skipped until its new URL is explicitly selected. Other tabs are left alone. Status reports the built and connected versions and the selected tab's result.

The helper polls only the local server every two seconds. A development-only Chrome alarm reconnects if the server or browser restarts. It exchanges build IDs and the selected test tab only; it does not serve or execute JavaScript received from the server. Production builds exclude the helper, localhost permission, and development marker; the alarms permission remains for the daily feed. Stop the server with Ctrl+C when finished. Loading a production build disables automatic reload; activating development again requires one manual extension reload.

## Development

For a browser preview, open `/sidepanel.html` at the Vite development URL. The preview displays the ChatGPT shell and uses browser local storage for settings; active-tab detection and extension-local settings require loading the built extension in Chrome. Preview storage is separate from the installed extension.

For file verification, open `/tests/files.html` on the development server. It checks storage and committed deletion using synthetic records, and provides a drop/paste target beside the panel. Reloading the panel should retain saved files, and deleting a test file through its context menu should keep it absent after reload. Verify the final drag/paste handoff in the loaded extension and ChatGPT as well; an embedded browser preview may not preserve native file drag or clipboard data between documents. This fixture is not included in the production build.

For automation verification, open `/tests/automation.html`. It mounts the actual panel beside a sanitized conversation fixture based on the supplied ChatGPT markup, with mocked Chrome scripting and downloads. **Run selector checks** verifies first-turn selection, unchanged prompts, generation states, refusals, and image selection. Start, Stop, Show panel, and Refuse next attempt exercise the complete UI flow. These fixtures do not contact ChatGPT or download real files and are not production build entries. Node regression tests cover scheduling, cancellation, stale output, refusals, download completion, and autosave in `tests/chatgpt-automation.test.ts` and `tests/stored-setting.test.ts`.

`App.vue` selects the page for the active website. The ChatGPT shell lives in `resources/js/pages/Chatgpt.vue`, with site detection in `resources/js/services/chatgpt-service.js`. Reusable panel components live in `resources/js/components/sidepanel`, the layout in `resources/js/layouts`, and storage helpers in `resources/js/repositories` and `resources/js/composables`. Define new storage keys in `config/storage-keys.js`.
