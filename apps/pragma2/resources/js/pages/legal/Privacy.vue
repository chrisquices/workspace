<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { cookies, terms } from '@/actions/App/Http/Controllers/LegalController';
import LegalLayout from '@/layouts/LegalLayout.vue';
import OperatorDetails from './partials/OperatorDetails.vue';

const sections = [
    { id: 'who-we-are', label: 'Who we are' },
    { id: 'guest-participation', label: 'Students and guest access' },
    { id: 'information', label: 'Information we handle' },
    { id: 'recordings', label: 'Calls and recordings' },
    { id: 'use-and-sharing', label: 'Use and sharing' },
    { id: 'schools-and-children', label: 'Students aged 13 and older' },
    { id: 'retention', label: 'Storage and deletion' },
    { id: 'international-use', label: 'International use' },
    { id: 'your-rights', label: 'Your choices and rights' },
    { id: 'updates', label: 'Policy updates' },
];
</script>

<template>
    <LegalLayout heading="Privacy Policy" summary="How Pragma handles instructor information, guest participation, and optional lesson recordings." :sections="sections">
        <section id="who-we-are">
            <h2>Who we are</h2>
            <p>Pragma is a browser learning environment for classrooms and colleges. This policy covers the Pragma website and service. “Pragma,” “we,” and “us” refer to the company identified below.</p>
            <OperatorDetails />
            <p>An institution decides how Pragma is used for its classes, including lesson content, participants, and recording. Its own privacy notices may also apply. Our responsibilities for information handled on an institution’s behalf are set out in its agreement with Pragma and applicable law.</p>
        </section>

        <section id="guest-participation">
            <h2>Students and guest access</h2>
            <p>Students can join through a host’s session link without creating an account, supplying an email address, or entering a date of birth. Guest participation does not create a stored student profile.</p>
            <p>Capsule Containers run in the browser. During a class, the instructor can see and assist with a student’s editor. Information that participants show or say during a session can be visible or audible to others, and may appear in a host’s recording.</p>
        </section>

        <section id="information">
            <h2>Information we handle</h2>
            <dl>
                <div>
                    <dt>Instructor and institution information</dt>
                    <dd>Information associated with an instructor account or an institution’s relationship with Pragma, such as a name, work email, and correspondence about the service.</dd>
                </div>
                <div>
                    <dt>Messages you send us</dt>
                    <dd>Your contact information and the contents of a support or sales enquiry. Please avoid including student information that is unnecessary for your request.</dd>
                </div>
                <div>
                    <dt>Host recordings</dt>
                    <dd>A recording of the host’s screen, which may include lesson content and participants’ video and audio. These recordings are stored on Pragma’s servers for the host.</dd>
                </div>
                <div>
                    <dt>Cookies and browser storage</dt>
                    <dd>Information used for website sessions and browser features, described in the <Link :href="cookies()">Cookie Policy</Link>.</dd>
                </div>
                <div>
                    <dt>Connection information</dt>
                    <dd>The website and video calls process temporary connection information to function. Pragma does not retain server logs, including IP-address histories, connection logs, or error reports.</dd>
                </div>
            </dl>
            <p class="legal-pending"><strong>Verification pending:</strong> the temporary connection data used by the deployed website and video calls, confirmation that server logging matches this policy, and any technical data retained independently by the hosting provider.</p>
        </section>

        <section id="recordings">
            <h2>Calls and recordings</h2>
            <p>Recording is optional and controlled by the host. A teacher records their own screen; if student video or audio is included in that recording, it becomes part of the stored recording. Students do not need accounts for this to happen.</p>
            <p>Video calls run on Pragma’s own servers. Participants see a notice before recording starts and a visible indicator while recording is active.</p>
            <p>Hosts can replay, share, and download their recordings. Anyone with a shared recording link can view the recording, including someone who receives a forwarded link.</p>
            <p>Before recording, the institution or host must explain what will be captured, why it is needed, and who may receive it, including how shared links work. They must obtain any permissions required for that class. A recording notice or indicator does not replace those permissions. Pragma remains responsible for its own legal obligations.</p>
            <p>If you have a concern about being recorded, contact your instructor or institution before the recording begins. Turning off a camera or microphone does not remove material already recorded.</p>
            <p>Downloaded copies are held outside Pragma. Deleting a recording from Pragma cannot remove copies that a recipient has already downloaded; the recipient or institution must address those copies separately.</p>
        </section>

        <section id="use-and-sharing">
            <h2>How information is used and shared</h2>
            <p>We use information to provide institutional access, run the service, store and deliver host recordings, answer enquiries, and manage our relationship with an institution. Information may also be needed to address security incidents, enforce the service agreement, or meet legal obligations.</p>
            <p>Session content is available to participants through the features the host enables. Shared recording links allow anyone holding the link to view the recording.</p>
            <p>DigitalOcean hosts the Pragma product. Data retained by Pragma is stored on local servers in the United States, and Pragma runs video calls on its own servers.</p>
            <p>Pragma does not use analytics or advertising trackers. Pragma staff do not access recordings for technical support, including when a host offers permission.</p>
            <p>Information may be disclosed when required by law or where legally necessary to protect people or the service. An institution’s agreement must define instructions and safeguards for information handled on its behalf.</p>
            <p class="legal-pending"><strong>Verification pending:</strong> the hosting provider’s processing terms and independent data handling, the deployed security measures and access controls, and any additional provider disclosures needed for the final service.</p>
        </section>

        <section id="schools-and-children">
            <h2>Students aged 13 and older</h2>
            <p>Students must be at least 13 years old to use Pragma. Institutions and hosts must invite only students who meet this minimum. Students are not asked to provide a date of birth when joining as guests.</p>
            <p>Pragma is supplied to institutions and their authorized instructors. The institution chooses participants and arranges the notices and permissions needed for its classes. The minimum age does not remove privacy or educational protections that apply to minors, or obligations that apply directly to Pragma.</p>
            <p>A parent or student with a question about a particular class or recording can contact the institution and, using the contact details above once completed, Pragma.</p>
        </section>

        <section id="retention">
            <h2>Storage and deletion</h2>
            <dl>
                <div>
                    <dt>Recordings in the host’s library</dt>
                    <dd>Recordings stay in the library until the host deletes them or the account is terminated.</dd>
                </div>
                <div>
                    <dt>Trash — 30 days</dt>
                    <dd>Deleting a recording moves it to Trash. The host can restore it for 30 days, after which it is permanently deleted.</dd>
                </div>
                <div>
                    <dt>Recording backups</dt>
                    <dd>Pragma does not keep backup copies of recordings.</dd>
                </div>
                <div>
                    <dt>Account termination</dt>
                    <dd>Recordings associated with a terminated account, including recordings in Trash, are deleted following account termination. Hosts should download any recordings they need before the account is terminated.</dd>
                </div>
            </dl>
            <p>These deletion rules apply to copies held by Pragma. They do not remove files that a host or recipient has already downloaded.</p>
            <p class="legal-pending"><strong>Undecided:</strong> retention periods for instructor and institution account details, enquiries, and correspondence, including any records that must be retained for legal reasons.</p>
            <p>For a recording relating to a class, identify the institution, host, and approximate session date when requesting access or deletion. Do not send an entire class recording just to identify yourself.</p>
        </section>

        <section id="international-use">
            <h2>International use</h2>
            <p>Pragma is based in the United States and stores its retained data on local servers in the United States. Institutions in other countries may use the service, which can involve transferring information to the United States. Applicable privacy obligations depend on the institution, participants, and the way the service is provided.</p>
            <p>Where European or UK data-protection law applies, the final notice must identify the legal basis for each relevant use. Providing a service, complying with a legal obligation, consent, and legitimate interests have different requirements; joining a session does not provide blanket consent to every use of information.</p>
            <p class="legal-pending"><strong>Verification pending:</strong> the applicable legal bases and roles, any required international-transfer safeguards, and representative or data-protection contact details where applicable. The necessary data-processing arrangements must be established before this draft becomes a final policy.</p>
        </section>

        <section id="your-rights">
            <h2>Your choices and rights</h2>
            <p>Depending on applicable law, you may have rights to access or correct your information, request deletion, obtain a copy, restrict or object to a use, or withdraw consent for future processing. You may also be entitled to complain to a privacy regulator.</p>
            <p>Use the privacy contact listed above once it is completed. We may need enough information to verify the request and locate the relevant material. Where the institution controls the information, requests may need to be coordinated with it. This does not prevent you from contacting Pragma directly.</p>
            <p>Browser storage choices are explained in the <Link :href="cookies()">Cookie Policy</Link>. Responsibilities for using and sharing class material are covered in the <Link :href="terms()">Terms of Service</Link>.</p>
        </section>

        <section id="updates">
            <h2>Policy updates</h2>
            <p>The date at the top identifies the latest revision. Material changes to information practices must be communicated as required by law and the institution’s agreement, with additional consent obtained where necessary.</p>
        </section>
    </LegalLayout>
</template>
