<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { privacy } from '@/actions/App/Http/Controllers/LegalController';
import LegalLayout from '@/layouts/LegalLayout.vue';

const sections = [
    { id: 'our-aim', label: 'Our aim' },
    { id: 'current-status', label: 'Current status' },
    { id: 'classroom-content', label: 'Classroom content' },
    { id: 'report-a-barrier', label: 'Report a barrier' },
    { id: 'statement-updates', label: 'Statement updates' },
];
</script>

<template>
    <LegalLayout heading="Accessibility" summary="Our accessibility aims, current assessment status, and how to describe a barrier you encounter in Pragma." :sections="sections">
        <section id="our-aim">
            <h2>Our aim</h2>
            <p>Pragma should be usable by instructors and students with disabilities, including people who navigate by keyboard, use a screen reader, enlarge text, or need an alternative to audio or visual information.</p>
            <p class="legal-pending"><strong>Undecided:</strong> a formal conformance target under the <a href="https://www.w3.org/TR/WCAG22/">Web Content Accessibility Guidelines</a>. This draft makes no claim of verified conformance.</p>
        </section>

        <section id="current-status">
            <h2>Current status</h2>
            <p>The public pages include a skip-to-content link, visible keyboard focus, responsive layouts, and support for reduced-motion preferences.</p>
            <p>A verified conformance assessment is not available for this draft. Accessibility of the editor, terminal, file management, video calls, and recording playback needs to be evaluated with the browsers and assistive technologies used by students and instructors.</p>
            <p>Do not assume that live captions, recording captions, transcripts, or complete screen-reader support are available. Institutions should confirm their requirements before relying on Pragma for a class.</p>
            <p class="legal-pending"><strong>Verification pending:</strong> audit results, tested browser and assistive-technology combinations, known barriers, and available alternatives. Remediation commitments remain undecided until the assessment is available.</p>
        </section>

        <section id="classroom-content">
            <h2>Classroom content</h2>
            <p>Instructors choose their lesson materials and how they present them. Accessible teaching may require spoken explanations of visual changes, text alternatives, captions, or an alternative way to complete an activity.</p>
            <p>Students should raise class-specific access needs with their institution. Pragma remains responsible for addressing accessibility issues in the platform itself; responsibility for teaching materials does not remove that responsibility.</p>
        </section>

        <section id="report-a-barrier">
            <h2>Report an accessibility barrier</h2>
            <p>Use the support contact in the <Link :href="privacy()">Privacy Policy</Link> once it is completed. To help us understand an issue, include:</p>
            <ul>
                <li>The page or feature and the task you were trying to complete.</li>
                <li>What prevented you from completing it.</li>
                <li>Your browser and any assistive technology, if you are comfortable sharing them.</li>
                <li>Your preferred way for us to respond.</li>
            </ul>
            <p>You do not need to disclose a diagnosis or include student recordings to describe an accessibility problem.</p>
            <p class="legal-pending"><strong>Undecided:</strong> the public support contact and any escalation process.</p>
        </section>

        <section id="statement-updates">
            <h2>Statement updates</h2>
            <p>This statement will need to reflect completed accessibility evaluations and changes to the service. The date above records the latest revision of this draft.</p>
        </section>
    </LegalLayout>
</template>
