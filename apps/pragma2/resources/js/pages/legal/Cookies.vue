<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { privacy } from '@/actions/App/Http/Controllers/LegalController';
import LegalLayout from '@/layouts/LegalLayout.vue';

const sections = [
    { id: 'about-browser-storage', label: 'About browser storage' },
    { id: 'website-cookies', label: 'Website cookies' },
    { id: 'local-storage', label: 'Local storage' },
    { id: 'optional-storage', label: 'Optional storage and consent' },
    { id: 'your-controls', label: 'Your browser controls' },
    { id: 'contact-and-updates', label: 'Contact and updates' },
];
</script>

<template>
    <LegalLayout heading="Cookie Policy" summary="What Pragma stores in your browser, what it is used for, and how you can manage it." :sections="sections">
        <section id="about-browser-storage">
            <h2>About browser storage</h2>
            <p>Cookies are small values stored by your browser and sent with relevant website requests. Local storage keeps information in your browser between visits; it is not automatically sent with each request.</p>
            <p>Pragma uses browser storage for website functionality. A website session cookie is separate from a classroom session, a student account, or a lesson recording.</p>
        </section>

        <section id="website-cookies">
            <h2>Website cookies</h2>
            <dl>
                <div>
                    <dt>Website session</dt>
                    <dd>Keeps requests associated with the same website visit and supports an instructor’s sign-in. The cookie name depends on the deployed application configuration. Provider: Pragma. Exact name and lifetime: pending deployment verification.</dd>
                </div>
                <div>
                    <dt>Request protection — XSRF-TOKEN</dt>
                    <dd>Helps protect forms and other requests against cross-site request forgery. Provider: Pragma. Lifetime follows the website’s session configuration and must be confirmed for deployment.</dd>
                </div>
            </dl>
            <p>These cookies support website operation and security. Blocking them can prevent sign-in or forms from working correctly.</p>
            <p class="legal-pending"><strong>Verification pending:</strong> the complete deployed cookie inventory, including any hosting, persistent sign-in, preference, or video-call cookies, their providers, purposes, and expiry periods.</p>
        </section>

        <section id="local-storage">
            <h2>Local storage</h2>
            <dl>
                <div>
                    <dt>Library preview — pragma-library-demo</dt>
                    <dd>Stores demo recording and folder metadata in your browser so changes in the library preview survive a page refresh. It does not store the video files themselves. Provider: Pragma. This data remains until it is overwritten or the browser’s site data is cleared.</dd>
                </div>
            </dl>
            <p>Clearing local storage resets those browser-held changes. It does not delete a recording held on Pragma’s servers or a file already downloaded to a computer.</p>
        </section>

        <section id="optional-storage">
            <h2>Optional storage and consent</h2>
            <p>Pragma does not use analytics or advertising trackers. If optional tools are introduced, this policy must identify their purposes, providers, and lifetimes, and the website must offer the choices required by applicable law.</p>
            <p>Where consent is required, that storage must remain off until the user chooses to allow it, and withdrawing that choice must be possible. Reading this policy or continuing to browse is not, by itself, consent to optional tracking.</p>
            <p class="legal-pending"><strong>Verification pending:</strong> which storage is necessary for requested features, which storage is optional, and any consent or preference controls needed before publication.</p>
        </section>

        <section id="your-controls">
            <h2>Your browser controls</h2>
            <p>Your browser’s privacy or site-data settings let you inspect and remove Pragma’s cookies and local storage. You can also block cookies, though doing so may affect sign-in and other website features.</p>
            <p>Removing cookies can sign you out. Settings apply to the browser and device where you change them; repeat the change on other browsers or devices if needed.</p>
            <p>Camera and microphone permissions are separate browser controls. Changing a cookie setting does not change those permissions or remove material already included in a recording.</p>
        </section>

        <section id="contact-and-updates">
            <h2>Contact and updates</h2>
            <p>The date at the top identifies the latest revision. This inventory must be updated when storage practices change. For information about recordings, personal information, and the contact details to be completed, see the <Link :href="privacy()">Privacy Policy</Link>.</p>
        </section>
    </LegalLayout>
</template>
