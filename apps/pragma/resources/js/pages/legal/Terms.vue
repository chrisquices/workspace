<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { privacy } from '@/actions/App/Http/Controllers/LegalController';
import LegalLayout from '@/layouts/LegalLayout.vue';
import OperatorDetails from './partials/OperatorDetails.vue';

const sections = [
    { id: 'about-these-terms', label: 'About these terms' },
    { id: 'institutional-access', label: 'Institutional access' },
    { id: 'teaching-and-sessions', label: 'Teaching and sessions' },
    { id: 'acceptable-use', label: 'Acceptable use' },
    { id: 'recording-and-sharing', label: 'Recording and sharing' },
    { id: 'content-and-ownership', label: 'Content and ownership' },
    { id: 'commercial-terms', label: 'Quotes and agreements' },
    { id: 'availability-and-ending-access', label: 'Availability and ending access' },
    { id: 'responsibility-and-disputes', label: 'Responsibility and disputes' },
    { id: 'changes-and-contact', label: 'Changes and contact' },
];
</script>

<template>
    <LegalLayout heading="Terms of Service" summary="The terms for institutions, instructors, and guests using Pragma for programming lessons." :sections="sections">
        <section id="about-these-terms">
            <h2>About these terms</h2>
            <p>These terms describe the permitted use of Pragma by an institution, its authorized instructors, and guests invited to a session. Pragma provides a browser learning environment; the institution and instructor provide the curriculum, exercises, and teaching.</p>
            <p>An institution’s signed agreement governs its purchase and use of Pragma. Where that agreement expressly addresses the same subject differently, it takes precedence. Privacy and data-processing obligations are also governed by applicable law and any agreed data-processing terms.</p>
            <p>This document is a draft. It does not activate a subscription or charge a guest for joining a class.</p>
        </section>

        <section id="institutional-access">
            <h2>Institutional access</h2>
            <p>Instructor access is arranged through the institution’s relationship with Pragma. An instructor must be authorized to use the service for that institution, keep account credentials secure, and report suspected unauthorized access.</p>
            <p>Students must be at least 13 years old. They may join as guests through a host’s session link without creating an account or providing a date of birth. Institutions and hosts must invite only students who meet the minimum age. Share session links only with intended participants. A guest may take part only in sessions they are invited or otherwise authorized to join.</p>
            <p>The institution is responsible for supervising its classes and determining the notices, permissions, and arrangements needed for its students, including minors. These responsibilities do not replace Pragma’s own obligations under applicable law.</p>
        </section>

        <section id="teaching-and-sessions">
            <h2>Teaching and sessions</h2>
            <p>Capsule Containers provide a shared environment configuration for programming lessons. Instructors and students have editors, and instructors can demonstrate code and assist students in their editors.</p>
            <p>A host chooses the available session options, including voice and video calls, terminal access, internet access, file management, file downloads, and recording. Hosts must explain relevant restrictions and use remote assistance appropriately for the lesson.</p>
            <p>Pragma is intended for teaching and learning. It does not supply a curriculum, award qualifications, or guarantee a particular educational outcome. Do not rely on classroom Capsules to operate production systems or store the only copy of important work.</p>
        </section>

        <section id="acceptable-use">
            <h2>Acceptable use</h2>
            <p>Use Pragma lawfully and respect other participants. You must not:</p>
            <ul>
                <li>Enter another class, account, recording, or workspace without permission.</li>
                <li>Bypass session restrictions, interfere with the service, or attempt to access information outside your authorized environment.</li>
                <li>Use the service to distribute malware, attack other systems, or run activity unrelated to authorized teaching that harms the service or others.</li>
                <li>Harass participants, impersonate another person, or share unlawful material.</li>
                <li>Upload, record, or distribute material without the necessary rights and permissions.</li>
            </ul>
            <p>Follow the host’s classroom rules and your institution’s acceptable-use policy as well as these terms.</p>
        </section>

        <section id="recording-and-sharing">
            <h2>Recording and sharing</h2>
            <p>The host decides whether to record their screen. The resulting recording may include students’ faces, voices, code, and other information visible during the lesson. Recordings are stored by Pragma and can be replayed, shared, and downloaded by the host.</p>
            <p>Participants see a notice before recording begins and a visible indicator while recording is active. Anyone with a shared recording link can view the recording, including someone who receives a forwarded link.</p>
            <p>Before recording, the host or institution must explain the recording and its intended audience, obtain required permissions, and follow applicable recording and privacy laws. A guest joining a session does not by itself settle every permission needed to record or distribute that session.</p>
            <p>Share recordings only with authorized recipients and for permitted purposes. A recipient must not redistribute a recording beyond that permission. The institution and anyone downloading a copy are responsible for protecting and deleting the copies they hold outside Pragma when required.</p>
            <p>Pragma staff do not access recordings for technical support. Information handling, the 30-day Trash period, and recording deletion are described in the <Link :href="privacy()">Privacy Policy</Link>.</p>
        </section>

        <section id="content-and-ownership">
            <h2>Content and ownership</h2>
            <p>Using Pragma does not transfer ownership of lesson materials, code, or recordings to Pragma. Ownership and permissions remain with the relevant rights holders, subject to any arrangements between an institution, instructor, and student.</p>
            <p>You must have the rights needed for material you provide. You authorize Pragma to handle that material only as needed to deliver the requested service, including displaying session content and storing, replaying, and sharing recordings as instructed. This authorization does not grant ownership of the material.</p>
            <p>Pragma’s software and branding remain the property of their respective rights holders. Languages, packages, and frameworks used in Capsules may have their own licenses.</p>
        </section>

        <section id="commercial-terms">
            <h2>Quotes and institutional agreements</h2>
            <p>Pricing is agreed with the institution through a quote and service agreement. Requesting a quote does not create an obligation to purchase.</p>
            <p>The agreement must specify the service scope, fees, taxes, billing, subscription period, renewal, cancellation, and any refund terms. These public pages do not create automatic renewals or separate payment obligations for student guests.</p>
        </section>

        <section id="availability-and-ending-access">
            <h2>Availability and ending access</h2>
            <p>Access depends on compatible browser features and an internet connection. Maintenance, updates, and technical issues may interrupt the service. Any service guarantees would need to be set out in the institution’s agreement.</p>
            <p>Access may need to be restricted to address a security threat, unlawful activity, serious misuse, or the end of an institution’s agreement. Notice and an opportunity to resolve an issue should be provided where appropriate; urgent action may be necessary to protect participants or the service.</p>
            <p>Recordings associated with a terminated account are deleted following account termination. Hosts should download any recordings they need before termination. Retention of other information remains undecided, as identified in the Privacy Policy.</p>
        </section>

        <section id="responsibility-and-disputes">
            <h2>Responsibility and disputes</h2>
            <p>Each party remains responsible for its own conduct and legal obligations. Nothing in these terms removes rights or remedies that applicable law does not allow a contract to exclude.</p>
            <p class="legal-pending"><strong>Undecided:</strong> governing law, dispute venue, service guarantees, warranties, and any limits of liability. These provisions remain open for the institution’s agreement; this draft does not impose arbitration or a class-action waiver.</p>
        </section>

        <section id="changes-and-contact">
            <h2>Changes and contact</h2>
            <p>The date at the top identifies the latest revision. Material changes must be communicated and accepted where required by applicable law or the institution’s agreement. Posting a new version does not by itself override a signed agreement.</p>
            <OperatorDetails />
        </section>
    </LegalLayout>
</template>
