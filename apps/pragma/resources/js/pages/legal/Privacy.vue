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
    { id: 'schools-and-children', label: 'Schools and younger students' },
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
            </dl>
            <p class="legal-pending"><strong>To be confirmed:</strong> the technical information handled by production hosting and video-call services, including connection identifiers, diagnostics, and any temporary session data. The final policy must identify what is actually handled and why.</p>
        </section>

        <section id="recordings">
            <h2>Calls and recordings</h2>
            <p>Recording is optional and controlled by the host. A teacher records their own screen; if student video or audio is included in that recording, it becomes part of the stored recording. Students do not need accounts for this to happen.</p>
            <p>Hosts can replay recordings, share them with students, and download them. Before recording, the institution or host must explain what will be captured, why it is needed, who may receive it, and obtain any permissions required for that class. Pragma remains responsible for its own legal obligations.</p>
            <p>If you have a concern about being recorded, contact your instructor or institution before the recording begins. Turning off a camera or microphone does not remove material already recorded.</p>
            <p>Downloaded copies are held outside Pragma. Deleting a recording from Pragma cannot remove copies that a recipient has already downloaded; the recipient or institution must address those copies separately.</p>
            <p class="legal-pending"><strong>To be confirmed:</strong> the recording notice shown to participants, sharing permissions, video-call provider, and the process for restricting or deleting a recording.</p>
        </section>

        <section id="use-and-sharing">
            <h2>How information is used and shared</h2>
            <p>We use information to provide institutional access, run the service, store and deliver host recordings, answer enquiries, and manage our relationship with an institution. Information may also be needed to address security incidents, enforce the service agreement, or meet legal obligations.</p>
            <p>Session content is available to participants through the features the host enables. Recordings are disclosed to the host and recipients the host shares them with. Service providers may handle information as needed to deliver contracted hosting, storage, communications, or support.</p>
            <p>Information may be disclosed when required by law or where legally necessary to protect people or the service. An institution’s agreement must define instructions and safeguards for information handled on its behalf.</p>
            <p class="legal-pending"><strong>To be confirmed:</strong> the provider list, permitted provider uses, security safeguards, and whether any practices require additional disclosures about advertising, sale, or sharing under applicable privacy laws.</p>
        </section>

        <section id="schools-and-children">
            <h2>Schools and younger students</h2>
            <p>Pragma is supplied to institutions and their authorized instructors. The institution decides which students participate and is responsible for arranging an appropriate educational use, including notices and permissions required for its students.</p>
            <p>Guest access does not remove protections that may apply to children or educational information. Where a school’s authorization is permitted by law, its scope must be established with Pragma. An institution cannot waive obligations that the law places directly on Pragma.</p>
            <p>A parent or student with a question about a particular class or recording can contact the institution and, using the contact details above once completed, Pragma.</p>
        </section>

        <section id="retention">
            <h2>Storage and deletion</h2>
            <p>Retention should be limited to what is needed for the stated purpose, the institution’s agreement, and applicable legal requirements. Different periods may be needed for account information, correspondence, recordings, and security records.</p>
            <p class="legal-pending"><strong>To be confirmed:</strong> recording retention periods, deletion timing, backup expiry, account-closure handling, and any records retained for legal reasons. No specific deletion deadline is promised by this draft.</p>
            <p>For a recording relating to a class, identify the institution, host, and approximate session date when requesting access or deletion. Do not send an entire class recording just to identify yourself.</p>
        </section>

        <section id="international-use">
            <h2>International use</h2>
            <p>Pragma is based in the United States and may be used by institutions in other countries. Applicable privacy obligations depend on the institution, participants, and the way the service is provided.</p>
            <p>Where European or UK data-protection law applies, the final notice must identify the legal basis for each relevant use. Providing a service, complying with a legal obligation, consent, and legitimate interests have different requirements; joining a session does not provide blanket consent to every use of information.</p>
            <p class="legal-pending"><strong>To be confirmed:</strong> processing locations, the applicable legal bases and roles, any required international-transfer safeguards, and representative or data-protection contact details where applicable.</p>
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
