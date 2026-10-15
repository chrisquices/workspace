<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowDown, ArrowRight, Box, Check, CircleDot, Download, FolderCog, Globe2, MonitorUp, Play, Share2, SquareTerminal, Video } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'workspace-packages/ui/card';
import { index as booking } from '@/actions/App/Http/Controllers/BookingController';
import JavaScriptIcon from '../../../img/JavaScript.svg';
import TypeScriptIcon from '../../../img/TypeScript.svg';
import PythonIcon from '../../../img/Python.svg';
import JavaIcon from '../../../img/Java.svg';
import PHPIcon from '../../../img/PHP.svg';
import NodeIcon from '../../../img/Node.js.svg';
import VueIcon from '../../../img/Vue.js.svg';
import ReactIcon from '../../../img/React.svg';
import SvelteIcon from '../../../img/Svelte.svg';
import MacOSIcon from '../../../img/macOS.svg';
import WindowsIcon from '../../../img/Windows.svg';
import LinuxIcon from '../../../img/Linux.svg';
import SessionPreview from './partials/SessionPreview.vue';

const props = defineProps<{
    metadata: {
        title: string;
        description: string;
        siteName: string;
        url: string;
        image: string;
    };
}>();

type Environment = {
    name: string;
    icon?: string;
};

const languages: Environment[] = [
    { name: 'Python', icon: PythonIcon },
    { name: 'Java', icon: JavaIcon },
    { name: 'JavaScript', icon: JavaScriptIcon },
    { name: 'TypeScript', icon: TypeScriptIcon },
    { name: 'PHP', icon: PHPIcon },
];

const webTools: Environment[] = [
    { name: 'Node.js', icon: NodeIcon },
    { name: 'npm' },
    { name: 'Vue', icon: VueIcon },
    { name: 'React', icon: ReactIcon },
    { name: 'Svelte', icon: SvelteIcon },
];

const overview = [
    { name: 'The same setup for every student', description: 'Capsule Containers give the whole class identical language versions, runtimes, tools, and configuration.', href: '#capsules', link: 'How Capsules work' },
    { name: 'Teach and help in the same editor', description: 'Demonstrate code in your editor, then work directly in a student’s editor when they need a hand.', href: '#teaching', link: 'See the classroom workspace' },
    { name: 'Invite students with a link', description: 'Create a session and share its link. Students join as guests, without creating an account.', href: '#guest-access', link: 'How students join' },
];

const capsuleSettings = ['Language versions', 'Runtime versions', 'Tools & frameworks', 'Configuration'];
const operatingSystems = [
    { name: 'macOS', icon: MacOSIcon },
    { name: 'Windows', icon: WindowsIcon },
    { name: 'Linux', icon: LinuxIcon },
];
const guestSteps = ['Create a session', 'Share its link', 'Students join as guests'];
const configuration = [
    { icon: Video, name: 'Voice and video calls', description: 'Enable microphones and cameras so you can explain code aloud and students can ask questions during remote classes. Keep calls off for an in-person lesson when you don’t need them.' },
    { icon: SquareTerminal, name: 'Terminal access', description: 'Let students type and run commands inside their Capsule when the lesson covers command-line tools. Disable terminal input when you want beginners to focus on the editor and the exercise.' },
    { icon: Globe2, name: 'Internet access', description: 'Choose whether the Capsule can connect to the internet. Enable access for exercises that fetch data from an online service, or disable it when the work should use only resources already in the environment.' },
    { icon: FolderCog, name: 'File management', description: 'Give students access to file management for lessons that involve organizing a workspace. Turn it off when you want the class to work with the existing set of files.' },
    { icon: Download, name: 'File downloads', description: 'Let students download workspace files to keep a copy of their exercises after class. Disable this option for sessions where you don’t want to offer file downloads.' },
    { icon: CircleDot, name: 'Session recording', description: 'Choose whether to record the host’s view of the lesson. Recordings are stored on Pragma’s servers so you can replay the explanation, share it with students, or download it for later.' },
];
</script>

<template>
    <main id="main-content" class="landing-page">
        <Head>
            <title>{{ props.metadata.title }}</title>
            <meta head-key="description" name="description" :content="props.metadata.description" />
            <meta head-key="robots" name="robots" content="index, follow" />
            <link head-key="canonical" rel="canonical" :href="props.metadata.url" />

            <meta head-key="og:type" property="og:type" content="website" />
            <meta head-key="og:site_name" property="og:site_name" :content="props.metadata.siteName" />
            <meta head-key="og:locale" property="og:locale" content="en_US" />
            <meta head-key="og:title" property="og:title" :content="`${props.metadata.title} - ${props.metadata.siteName}`" />
            <meta head-key="og:description" property="og:description" :content="props.metadata.description" />
            <meta head-key="og:url" property="og:url" :content="props.metadata.url" />
            <meta head-key="og:image" property="og:image" :content="props.metadata.image" />
            <meta head-key="og:image:type" property="og:image:type" content="image/png" />
            <meta head-key="og:image:width" property="og:image:width" content="512" />
            <meta head-key="og:image:height" property="og:image:height" content="512" />
            <meta head-key="og:image:alt" property="og:image:alt" content="Pragma logo" />

            <meta head-key="twitter:card" name="twitter:card" content="summary" />
            <meta head-key="twitter:title" name="twitter:title" :content="`${props.metadata.title} - ${props.metadata.siteName}`" />
            <meta head-key="twitter:description" name="twitter:description" :content="props.metadata.description" />
            <meta head-key="twitter:image" name="twitter:image" :content="props.metadata.image" />
            <meta head-key="twitter:image:alt" name="twitter:image:alt" content="Pragma logo" />
        </Head>

        <section class="hero-section">
            <div class="public-container landing-container hero-content">
                <p class="hero-label">For classrooms and colleges</p>
                <h1>Same environment.<br />Every student.</h1>
                <p class="hero-copy">Pragma is a learning environment for programming classes and college labs. Capsule Containers run entirely in the browser, giving every student the same runtimes, versions, and configuration.</p>
                <div class="hero-actions">

                    <!-- Get a quote -->
                    <Button type="button" variant="primary" size="lg" as-child class="landing-button">
                        <Link :href="booking()">Get a quote <ArrowRight class="size-4" /></Link>
                    </Button>

                    <!-- Explore the features -->
                    <Button type="button" variant="outline" size="lg" as-child class="landing-button">
                        <a href="#platform">Explore the features <ArrowDown class="size-4" /></a>
                    </Button>
                </div>
                <p class="hero-note">Teach your own curriculum. Students join without an account.</p>
                <dl class="hero-facts">
                    <div>
                        <dt>5 base languages</dt>
                        <dd>Plus runtimes & frameworks</dd>
                    </div>
                    <div>
                        <dt>In the browser</dt>
                        <dd>No local runtime installation</dd>
                    </div>
                    <div>
                        <dt>Guest access</dt>
                        <dd>A session link is all students need</dd>
                    </div>
                </dl>
            </div>
        </section>

        <section id="platform" class="overview-section bg-surface/50">
            <div class="public-container landing-container">
                <h2 class="sr-only">What your class gets</h2>
                <div class="overview-grid">

                    <!-- Classroom feature -->
                    <Card v-for="feature in overview" :key="feature.name" class="overview-card">
                        <CardHeader>
                            <CardTitle class="overview-title">{{ feature.name }}</CardTitle>
                            <CardDescription class="overview-description">{{ feature.description }}</CardDescription>
                        </CardHeader>

                        <CardContent>
                            <a :href="feature.href" class="text-link">{{ feature.link }} <ArrowRight class="size-3.5" /></a>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </section>

        <section id="teaching" class="landing-section muted-section">
            <div class="public-container landing-container">
                <div class="section-intro">
                    <p class="section-label">Teaching and remote help</p>
                    <h2 class="section-heading">Explain in your editor. Assist in theirs.</h2>
                    <p class="section-copy">Instructors and students have the same editor. Teach remote classes with video calls and automatic screen sharing, then work directly in a student’s editor to explain code, fix a mistake, or guide an exercise.</p>
                    <ul class="teaching-details">
                        <li><Video class="size-4" /> Voice & video calls</li>
                        <li><MonitorUp class="size-4" /> Automatic screen sharing</li>
                    </ul>
                </div>
                <div class="classroom-preview">
                    <SessionPreview />
                </div>
            </div>
        </section>

        <section id="languages" class="landing-section language-section">
            <div class="public-container landing-container">
                <div class="section-intro centered-intro">
                    <p class="section-label">What you can teach</p>
                    <h2 class="section-heading">From first lessons to web development.</h2>
                    <p class="section-copy">Capsules support five base languages, plus Node.js, npm, and frontend frameworks for more advanced lessons. A built-in web server and preview show the result beside the code.</p>
                </div>
                <div class="language-groups">
                    <div class="language-group">
                        <h3>Base languages</h3>
                        <ul class="language-list">
                            <li v-for="language in languages" :key="language.name"><img :src="language.icon" alt="" width="22" height="22" />{{ language.name }}</li>
                        </ul>
                    </div>
                    <div class="language-group">
                        <h3>Runtimes & web tools</h3>
                        <ul class="language-list">
                            <li v-for="tool in webTools" :key="tool.name"><img v-if="tool.icon" :src="tool.icon" alt="" width="22" height="22" />{{ tool.name }}</li>
                        </ul>
                    </div>
                </div>
            </div>
        </section>

        <div class="feature-sections">
            <section id="capsules" class="feature-section">
                <div class="public-container landing-container feature-row">
                    <div class="feature-copy">
                        <p class="section-label">The same setup for everyone</p>
                        <h2 class="section-heading">Capsule Containers</h2>
                        <p class="section-copy">A Capsule Container packages a lesson’s language runtimes, tools, and configuration into a learning environment that runs entirely in the browser. Every student gets the same versions and setup.</p>
                        <p class="section-copy">Capsules support Python, Java, JavaScript, TypeScript, and PHP, plus Node.js, npm, Vue, React, and Svelte.</p>
                    </div>
                    <figure class="capsule-manifest">
                        <figcaption class="manifest-heading">
                            <Box class="size-5" />
                            <div>
                                <strong>Capsule Container</strong>
                                <span>For every student</span>
                            </div>
                        </figcaption>
                        <dl class="manifest-settings">
                            <div v-for="setting in capsuleSettings" :key="setting">
                                <dt>{{ setting }}</dt>
                                <dd><Check class="size-3.5" /> Identical</dd>
                            </div>
                        </dl>
                    </figure>
                </div>
            </section>

            <section id="computers" class="feature-section">
                <div class="public-container landing-container feature-row feature-row-reversed">
                    <div class="feature-copy">
                        <p class="section-label">Your classroom computers</p>
                        <h2 class="section-heading">Use the computers your class already has.</h2>
                        <p class="section-copy">Capsules run entirely in the browser, on older classroom laptops and newer PCs alike. Students don’t need a powerful machine or locally installed runtimes.</p>
                    </div>
                    <ul class="device-illustration">
                        <li v-for="system in operatingSystems" :key="system.name" class="operating-system">
                            <span class="operating-system-icon" :style="{ maskImage: 'url(' + system.icon + ')' }" />
                            <span>{{ system.name }}</span>
                        </li>
                    </ul>
                </div>
            </section>

            <section id="recordings" class="feature-section">
                <div class="public-container landing-container feature-row">
                    <div class="feature-copy">
                        <p class="section-label">Lesson recordings</p>
                        <h2 class="section-heading">Record the lesson for later.</h2>
                        <p class="section-copy">The host chooses whether to record. Recordings are stored on Pragma’s servers, where the host can replay them, share them with students, or download a copy.</p>
                    </div>
                    <figure class="recording-illustration">
                        <div class="recording-preview">
                            <div class="recording-symbol"><Play class="size-7" /></div>
                            <span>Host’s lesson recording</span>
                        </div>
                        <figcaption class="recording-caption">
                            <strong>Variables · Class recording</strong>
                            <span>Stored on Pragma</span>
                        </figcaption>
                        <ul class="recording-actions">
                            <li><Play class="size-3.5" /> Replay</li>
                            <li><Share2 class="size-3.5" /> Share</li>
                            <li><Download class="size-3.5" /> Download</li>
                        </ul>
                    </figure>
                </div>
            </section>

            <section id="guest-access" class="feature-section">
                <div class="public-container landing-container feature-row feature-row-reversed">
                    <div class="feature-copy">
                        <p class="section-label">Guest access</p>
                        <h2 class="section-heading">A session link.<br />No student accounts.</h2>
                        <p class="section-copy">Creating a session gives the host a link to share. Students open that link and join as guests, without creating an account.</p>
                    </div>
                    <ol class="guest-steps">
                        <li v-for="(step, index) in guestSteps" :key="step"><span>{{ index + 1 }}</span>{{ step }}</li>
                    </ol>
                </div>
            </section>
        </div>

        <section id="session-settings" class="landing-section">
            <div class="public-container landing-container">
                <div class="section-intro centered-intro">
                    <p class="section-label">Session options</p>
                    <h2 class="section-heading">Configure each session.</h2>
                    <p class="section-copy">The host can turn each option below on or off when creating a session. Choose which tools and permissions to enable for your class, and whether to record the lesson.</p>
                </div>
                <div class="configuration-grid">

                    <!-- Session option -->
                    <Card v-for="option in configuration" :key="option.name" class="configuration-card">
                        <CardHeader>
                            <CardTitle class="configuration-title"><component :is="option.icon" class="size-4 shrink-0" />{{ option.name }}</CardTitle>
                        </CardHeader>

                        <CardContent>
                            <p class="configuration-description">{{ option.description }}</p>
                        </CardContent>
                    </Card>
                </div>
                <p class="template-note"><strong>Use the same setup again.</strong> Save a session as a template for quicker access before your next class.</p>
            </div>
        </section>

        <section id="pricing" class="quote-section">
            <div class="public-container landing-container">
                <div class="quote-panel">
                    <p class="section-label">For schools and colleges</p>
                    <h2 class="section-heading">Get a quote for your institution.</h2>
                    <p class="section-copy">Tell us your class sizes, student and instructor numbers, and session requirements. Pricing is quoted around your teaching needs.</p>

                    <!-- Get a quote -->
                    <Button type="button" variant="primary" size="lg" as-child class="landing-button">
                        <Link :href="booking()">Get a quote <ArrowRight class="size-4" /></Link>
                    </Button>
                </div>
            </div>
        </section>
    </main>
</template>

<style scoped>
.landing-container {
    max-width: 68rem;
}

.hero-section {
    border-bottom: 1px solid var(--border-faint);
    padding-block: 6rem 4.5rem;
    background: var(--surface);
}

.hero-section,
.quote-panel {
    position: relative;
    isolation: isolate;
    overflow: clip;
}

.hero-section::before,
.hero-section::after,
.quote-panel::before,
.quote-panel::after {
    position: absolute;
    z-index: -1;
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in oklab, var(--accent) 20%, transparent), color-mix(in oklab, var(--accent) 8%, transparent) 35%, transparent 70%);
    content: '';
    pointer-events: none;
}

.hero-section::before {
    top: -13rem;
    left: -12rem;
    width: clamp(28rem, 48vw, 46rem);
}

.hero-section::after {
    right: -10rem;
    bottom: -17rem;
    width: clamp(26rem, 44vw, 42rem);
    opacity: 0.75;
}

.hero-content {
    display: flex;
    align-items: center;
    flex-direction: column;
    text-align: center;
}

.hero-label {
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 0.4rem 0.75rem;
    color: var(--foreground-muted);
    font-size: 0.75rem;
    font-weight: 500;
}

.hero-content h1 {
    margin-top: 1.5rem;
    font-size: clamp(2.75rem, 5.2vw, 4.5rem);
    font-weight: 650;
    line-height: 1.1;
    letter-spacing: -0.045em;
}

.hero-copy {
    max-width: 40rem;
    margin-top: 1.5rem;
    color: var(--foreground-muted);
    font-size: 1rem;
    line-height: 1.85;
    text-wrap: pretty;
}

.hero-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
    margin-top: 1.75rem;
}

.landing-button {
    min-height: 2.9rem;
    gap: 0.75rem;
    border-radius: var(--radius-sm);
    padding-inline: 1.25rem;
    font-size: 0.85rem;
}

.hero-note {
    margin-top: 1rem;
    color: var(--foreground-subtle);
    font-size: 0.75rem;
    line-height: 1.8;
}

.hero-facts {
    display: grid;
    width: min(100%, 39rem);
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.5rem;
    border-top: 1px solid var(--border);
    margin-top: 2.5rem;
    padding-top: 1.5rem;
}

.hero-facts dt {
    color: var(--accent);
    font-size: 1rem;
    font-weight: 600;
}

.hero-facts dd {
    margin-top: 0.4rem;
    color: var(--foreground-muted);
    font-size: 0.7rem;
    line-height: 1.7;
}

.overview-section {
    padding-block: 3rem;
}

.overview-grid,
.configuration-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
}

.overview-card,
.configuration-card {
    border-radius: var(--radius-sm);
    background: var(--background);
    box-shadow: none;
}

.overview-card {
    justify-content: space-between;
    gap: 1.25rem;
    border-top: 2px solid var(--accent);
    padding-block: 1.5rem;
}

.overview-card :deep([data-slot='card-header']),
.configuration-card :deep([data-slot='card-header']) {
    grid-template-rows: auto;
    gap: 0.7rem;
    padding-inline: 1.25rem;
}

.overview-card :deep([data-slot='card-content']),
.configuration-card :deep([data-slot='card-content']) {
    padding-inline: 1.25rem;
}

.overview-title {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.5;
    letter-spacing: -0.015em;
}

.overview-description {
    font-size: 0.83rem;
    line-height: 1.8;
}

.text-link {
    display: inline-flex;
    width: fit-content;
    align-items: center;
    gap: 0.45rem;
    color: var(--accent);
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.7;
}

.text-link:hover {
    text-decoration: underline;
}

.landing-section {
    padding-block: 5rem;
}

.muted-section,
.feature-sections {
    border-block: 1px solid var(--border-faint);
    background: var(--surface);
}

.section-intro {
    display: grid;
    gap: 1rem;
    margin-bottom: 2.5rem;
}

.section-label {
    color: var(--accent);
    font-size: 0.7rem;
    font-weight: 600;
    line-height: 1.6;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}

.section-heading {
    font-size: clamp(1.8rem, 3vw, 2.5rem);
    font-weight: 600;
    line-height: 1.22;
    letter-spacing: -0.035em;
    text-wrap: balance;
}

.section-copy {
    max-width: 44rem;
    color: var(--foreground-muted);
    font-size: 0.95rem;
    line-height: 1.85;
    text-wrap: pretty;
}

.centered-intro {
    max-width: 44rem;
    justify-items: center;
    margin-inline: auto;
    text-align: center;
}

.teaching-details {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.5rem;
    margin-top: 0.25rem;
    color: var(--foreground-muted);
    font-size: 0.8rem;
}

.teaching-details li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
}

.classroom-preview {
    position: relative;
    isolation: isolate;
    margin-bottom: 2rem;
}

.classroom-preview::before {
    position: absolute;
    z-index: -1;
    inset: -3rem -1rem;
    background: radial-gradient(ellipse at center, color-mix(in oklab, var(--accent) 14%, transparent), transparent 70%);
    content: '';
    pointer-events: none;
}

.classroom-preview :deep(.session-preview) {
    border-radius: var(--radius);
    box-shadow: none;
}

.language-groups {
    display: grid;
    gap: 1.75rem;
    max-width: 48rem;
    margin-inline: auto;
}

.language-group {
    display: grid;
    gap: 0.85rem;
}

.language-group h3 {
    color: var(--foreground-muted);
    font-size: 0.75rem;
    text-align: center;
}

.language-list {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
}

.language-list li {
    display: flex;
    min-height: 2.9rem;
    align-items: center;
    gap: 0.6rem;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 0.7rem 1rem;
    font-size: 0.83rem;
}

.language-list img {
    width: 1.35rem;
    height: 1.35rem;
    object-fit: contain;
}

.feature-section + .feature-section {
    border-top: 1px solid var(--border-faint);
}

.feature-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: center;
    gap: clamp(3rem, 7vw, 7rem);
    padding-block: 5rem;
}

.feature-row-reversed .feature-copy {
    grid-column: 2;
    grid-row: 1;
}

.feature-row-reversed > :last-child {
    grid-column: 1;
    grid-row: 1;
}

.feature-copy {
    display: grid;
    gap: 1rem;
}

.capsule-manifest {
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--background);
}

.manifest-heading {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    border-bottom: 1px solid var(--border);
    padding: 1.25rem;
    color: var(--accent);
}

.manifest-heading strong,
.manifest-heading span {
    display: block;
}

.manifest-heading strong {
    color: var(--foreground);
    font-size: 0.85rem;
    font-weight: 600;
}

.manifest-heading span {
    margin-top: 0.2rem;
    color: var(--foreground-subtle);
    font-size: 0.72rem;
}

.manifest-settings {
    padding: 0.25rem 1.25rem;
    font-size: 0.8rem;
}

.manifest-settings > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-block: 1rem;
}

.manifest-settings > div + div {
    border-top: 1px solid var(--border-faint);
}

.manifest-settings dd {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--foreground-muted);
    font-size: 0.75rem;
    white-space: nowrap;
}

.device-illustration {
    display: grid;
    min-height: 14rem;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: center;
    gap: 1.25rem;
}

.operating-system {
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 1.25rem;
    color: var(--foreground-muted);
    font-size: 0.8rem;
}

.operating-system-icon {
    width: 3.5rem;
    height: 3.5rem;
    flex-shrink: 0;
    background: var(--foreground);
    mask-position: center;
    mask-repeat: no-repeat;
    mask-size: contain;
}

.recording-illustration {
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--background);
}

.recording-preview {
    display: flex;
    min-height: 10rem;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 1rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    color: var(--foreground-muted);
    font-size: 0.72rem;
}

.recording-symbol {
    display: grid;
    width: 3.5rem;
    height: 3.5rem;
    place-items: center;
    border: 1px solid var(--border);
    border-radius: 50%;
    color: var(--accent);
}

.recording-caption {
    display: grid;
    gap: 0.3rem;
    padding: 1.25rem;
    font-size: 0.85rem;
}

.recording-caption strong {
    font-weight: 500;
}

.recording-caption span {
    color: var(--foreground-subtle);
    font-size: 0.72rem;
}

.recording-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.25rem;
    border-top: 1px solid var(--border-faint);
    padding: 1rem 1.25rem;
    color: var(--foreground-muted);
    font-size: 0.75rem;
}

.recording-actions li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
}

.guest-steps {
    display: grid;
}

.guest-steps li {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    padding-block: 1.25rem;
    font-size: 0.95rem;
}

.guest-steps li + li {
    border-top: 1px solid var(--border);
}

.guest-steps li > span {
    display: grid;
    width: 2.5rem;
    height: 2.5rem;
    flex-shrink: 0;
    place-items: center;
    border: 1px solid var(--border);
    border-radius: 50%;
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: 0.85rem;
}

.configuration-card {
    gap: 0.8rem;
    padding-block: 1.5rem;
}

.configuration-title {
    gap: 0.6rem;
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.5;
}

.configuration-description {
    color: var(--foreground-muted);
    font-size: 0.83rem;
    line-height: 1.85;
}

.template-note {
    margin-top: 2rem;
    color: var(--foreground-muted);
    font-size: 0.85rem;
    line-height: 1.85;
    text-align: center;
}

.template-note strong {
    color: var(--foreground);
    font-weight: 500;
}

.quote-section {
    padding-bottom: 5rem;
}

.quote-panel {
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 1.25rem;
    border: 1px solid var(--border-faint);
    border-radius: var(--radius);
    padding: 4rem 2rem;
    background: var(--surface);
    text-align: center;
}

.quote-panel .section-copy {
    max-width: 35rem;
}

.quote-panel::before {
    top: -15rem;
    left: -12rem;
    width: 32rem;
    opacity: 0.8;
}

.quote-panel::after {
    right: -12rem;
    bottom: -18rem;
    width: 36rem;
}

.quote-panel .landing-button {
    margin-top: 0.5rem;
}

@media (max-width: 900px) {
    .overview-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .configuration-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .feature-row {
        gap: 2.5rem;
    }
}

@media (max-width: 640px) {
    .hero-section {
        padding-block: 3.5rem 3rem;
    }

    .hero-section::before {
        top: -10rem;
        left: -18rem;
    }

    .hero-section::after {
        right: -16rem;
        bottom: -13rem;
    }

    .hero-content h1 {
        font-size: clamp(2.4rem, 9vw, 3.5rem);
    }

    .hero-copy {
        font-size: 0.9rem;
    }

    .hero-facts {
        gap: 0.8rem;
        margin-top: 2rem;
    }

    .hero-facts dt {
        font-size: 0.85rem;
    }

    .hero-facts dd {
        font-size: 0.65rem;
    }

    .overview-section {
        padding-block: 2rem;
    }

    .landing-section,
    .feature-row {
        padding-block: 3.5rem;
    }

    .feature-row,
    .configuration-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .feature-row-reversed .feature-copy,
    .feature-row-reversed > :last-child {
        grid-column: auto;
        grid-row: auto;
    }

    .feature-row {
        gap: 2rem;
    }

    .device-illustration {
        min-height: 10rem;
    }

    .operating-system-icon {
        width: 3rem;
        height: 3rem;
    }

    .quote-section {
        padding-bottom: 3.5rem;
    }

    .quote-panel {
        padding: 3rem 1.25rem;
    }
}

@media (max-width: 380px) {
    .hero-actions {
        width: 100%;
        flex-direction: column;
    }

    .hero-facts {
        grid-template-columns: minmax(0, 1fr);
        gap: 1rem;
    }
}
</style>
