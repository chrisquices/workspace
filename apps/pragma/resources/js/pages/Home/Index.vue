<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowDown, ArrowUpRight, Box, Check, CircleDot, Copy, Download, FileCode2, FolderCog, Globe2, MonitorUp, Play, Share2, SquareTerminal, Video } from '@lucide/vue';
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
    <main id="main-content">
        <Head>
            <title>Identical browser environments for programming classes</title>
            <meta name="description" content="Pragma gives every student the same Capsule Container in the browser. Teach with video calls, assist in student editors, record lessons, and invite students without accounts." />
        </Head>

        <section class="hero-section">
            <div class="public-container">
                <div class="hero-intro">
                    <h1 class="hero-heading">Same environment.<br />Every <span>student.</span></h1>
                    <div class="hero-description">
                        <p class="public-copy">Pragma is a learning environment for programming classes and college labs. Capsule Containers run entirely in the browser, giving every student the same runtimes, versions, and configuration.</p>
                        <div class="flex flex-wrap items-center gap-3">

                            <!-- Get a quote -->
                            <Button type="button" variant="primary" size="lg" as-child class="public-button">
                                <Link :href="booking()">Get a quote <ArrowUpRight class="size-4" /></Link>
                            </Button>

                            <!-- Explore the features -->
                            <Button type="button" variant="ghost" size="lg" as-child>
                                <a href="#platform">Explore the features <ArrowDown class="size-4" /></a>
                            </Button>
                        </div>
                        <span class="text-xs leading-6 text-foreground-subtle">Teach your own curriculum. Students join without an account.</span>
                    </div>
                </div>
                <SessionPreview />
            </div>
        </section>

        <section id="platform" class="public-section public-container">
            <div class="section-intro">
                <h2 class="public-heading">What your class gets.</h2>
            </div>
            <div class="feature-grid">

                <!-- Capsule Containers -->
                <Card class="feature-card feature-wide">
                    <CardHeader>
                        <CardTitle class="feature-title">Capsule Containers</CardTitle>
                        <CardDescription class="feature-description">A Capsule Container packages a lesson’s language runtimes, tools, and configuration into a learning environment that runs entirely in the browser. Every student gets the same versions and setup. Capsules support Python, Java, JavaScript, TypeScript, and PHP, plus Node.js, npm, Vue, React, and Svelte.</CardDescription>
                    </CardHeader>

                    <CardContent>
                        <div class="capsule-manifest">
                            <div class="manifest-heading"><Box class="size-5 text-accent" /><span>Container</span><span class="ml-auto text-xs text-foreground-subtle">For every student</span></div>
                            <dl class="manifest-settings">
                                <div v-for="setting in capsuleSettings" :key="setting">
                                    <dt>{{ setting }}</dt>
                                    <dd><Check class="size-3.5 text-accent" /> Identical</dd>
                                </div>
                            </dl>
                        </div>
                    </CardContent>
                </Card>

                <!-- Use the computers your class already has. -->
                <Card class="feature-card">
                    <CardHeader>
                        <CardTitle class="feature-title">Use the computers your class already has.</CardTitle>
                        <CardDescription class="feature-description">Capsules run entirely in the browser, on older classroom laptops and newer PCs alike. Students don’t need a powerful machine or locally installed runtimes.</CardDescription>
                    </CardHeader>

                    <CardContent>
                        <ul class="device-illustration">
                            <li v-for="system in operatingSystems" :key="system.name" class="operating-system">
                                <span class="operating-system-icon" :style="{ maskImage: 'url(' + system.icon + ')' }" />
                                <span>{{ system.name }}</span>
                            </li>
                        </ul>
                    </CardContent>
                </Card>

                <!-- Record the lesson for later. -->
                <Card class="feature-card">
                    <CardHeader>
                        <CardTitle class="feature-title">Record the lesson for later.</CardTitle>
                        <CardDescription class="feature-description">The host chooses whether to record. Recordings are stored on Pragma’s servers, where the host can replay them, share them with students, or download a copy.</CardDescription>
                    </CardHeader>

                    <CardContent>
                        <div class="recording-illustration">
                            <div class="recording-thumbnail"><Play class="size-6" /></div>
                            <div>
                                <p class="text-sm font-medium">Variables · Class recording</p>
                                <p class="mt-1 text-xs text-foreground-subtle">Stored on Pragma</p>
                            </div>
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <span class="detail-label"><Play class="size-3.5" /> Replay</span>
                            <span class="detail-label"><Share2 class="size-3.5" /> Share with students</span>
                            <span class="detail-label"><Download class="size-3.5" /> Download</span>
                        </div>
                    </CardContent>
                </Card>

                <!-- Explain in your editor. Assist in theirs. -->
                <Card class="feature-card feature-wide">
                    <CardHeader>
                        <CardTitle class="feature-title">Explain in your editor. Assist in theirs.</CardTitle>
                        <CardDescription class="feature-description">Instructors and students have the same editor. Teach remote classes with video calls and automatic screen sharing, then work directly in a student’s editor to explain code, fix a mistake, or guide an exercise.</CardDescription>
                    </CardHeader>

                    <CardContent>
                        <div class="editor-pair">
                            <div><FileCode2 class="size-5 text-accent" /><p>Your editor</p><span>Demonstrate to the class</span></div>
                            <div><FileCode2 class="size-5 text-accent" /><p>Student’s editor</p><span>Help with their code</span></div>
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <span class="detail-label"><Video class="size-3.5" /> Voice & video</span>
                            <span class="detail-label"><MonitorUp class="size-3.5" /> Automatic screen sharing</span>
                        </div>
                    </CardContent>
                </Card>

                <!-- A session link. No student accounts. -->
                <Card id="guest-access" class="feature-card">
                    <CardHeader>
                        <CardTitle class="feature-title">A session link. No student accounts.</CardTitle>
                        <CardDescription class="feature-description">Creating a session gives the host a link to share. Students open that link and join as guests, without creating an account.</CardDescription>
                    </CardHeader>

                    <CardContent>
                        <ol class="guest-steps">
                            <li v-for="(step, index) in guestSteps" :key="step"><span>{{ index + 1 }}</span>{{ step }}</li>
                        </ol>
                    </CardContent>
                </Card>

                <!-- From first lessons to web development. -->
                <Card id="languages" class="feature-card feature-wide">
                    <CardHeader>
                        <CardTitle class="feature-title">From first lessons to web development.</CardTitle>
                        <CardDescription class="feature-description">Capsules support five base languages, plus Node.js, npm, and frontend frameworks for more advanced lessons. A built-in web server and preview show the result beside the code.</CardDescription>
                    </CardHeader>

                    <CardContent>
                        <div class="space-y-3">
                            <p class="tool-group-label">Base languages</p>
                            <ul class="language-list">
                                <li v-for="language in languages" :key="language.name"><img :src="language.icon" alt="" width="20" height="20" />{{ language.name }}</li>
                            </ul>
                        </div>
                        <div class="space-y-3">
                            <p class="tool-group-label">Runtimes & web tools</p>
                            <ul class="language-list">
                                <li v-for="tool in webTools" :key="tool.name"><img v-if="tool.icon" :src="tool.icon" alt="" width="20" height="20" /><Box v-else class="size-5 text-foreground-muted" />{{ tool.name }}</li>
                            </ul>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </section>

        <section id="session-settings" class="public-section public-container pt-0!">
            <div class="section-intro">
                <h2 class="public-heading">Configure each session.</h2>
                <p class="public-copy max-w-md">The host can turn each option below on or off when creating a session. Choose which tools and permissions to enable for your class, and whether to record the lesson.</p>
            </div>
            <dl class="configuration-grid">
                <div v-for="option in configuration" :key="option.name" class="configuration-option">
                    <dt class="flex items-center gap-4 text-sm font-medium"><component :is="option.icon" class="size-5 shrink-0 text-accent" />{{ option.name }}</dt>
                    <dd class="mt-2 pl-9 text-sm leading-6 text-foreground-muted">{{ option.description }}</dd>
                </div>
            </dl>
        </section>

        <section id="pricing" class="public-section public-container pt-0!">
            <div class="quote-panel">
                <div class="space-y-5">
                    <h2 class="public-heading">Get a quote<br />for your institution.</h2>
                    <p class="public-copy max-w-md">Tell us your class sizes, student and instructor numbers, and session requirements.</p>
                </div>
                <div class="quote-details">
                    <p class="text-sm leading-6 text-foreground-muted">Pricing for schools and colleges is quoted around your teaching needs.</p>

                    <!-- Get a quote -->
                    <Button type="button" variant="primary" size="lg" as-child class="public-button w-full justify-between">
                        <Link :href="booking()">Get a quote <ArrowUpRight class="size-4" /></Link>
                    </Button>
                </div>
            </div>
        </section>
    </main>
</template>

<style scoped>
.hero-section {
    padding-block: 5.5rem 5rem;
    background: radial-gradient(ellipse at 70% 80%, color-mix(in oklab, var(--accent) 5%, transparent), transparent 65%);
}

.hero-intro {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    align-items: end;
    gap: 4rem;
    padding-block: 2rem 4rem;
}

.hero-heading {
    font-size: clamp(3rem, 5.4vw, 4.75rem);
    font-weight: 500;
    line-height: 1.05;
    letter-spacing: -0.065em;
}

.hero-heading span {
    color: var(--accent);
}

.hero-description {
    display: flex;
    max-width: 28rem;
    flex-direction: column;
    gap: 1.5rem;
    padding-bottom: 0.2rem;
}

.section-intro {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 3rem;
    margin-bottom: 3rem;
}

.feature-grid {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 1.25rem;
}

.feature-card {
    grid-column: span 5;
    justify-content: space-between;
    gap: 2rem;
    overflow: hidden;
    padding-block: 2rem;
    border-radius: var(--radius-xl);
    background: var(--surface);
    box-shadow: none;
}

.feature-wide {
    grid-column: span 7;
}

.feature-title {
    font-size: 1.35rem;
    font-weight: 500;
    line-height: 1.3;
    letter-spacing: -0.025em;
}

.feature-description {
    max-width: 34rem;
    margin-top: 0.25rem;
    line-height: 1.8;
    color: var(--foreground-muted);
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
    gap: 0.75rem;
    border-bottom: 1px solid var(--border);
    padding: 1rem;
    font-size: 0.8rem;
    font-weight: 500;
}

.manifest-settings {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.5rem;
    padding: 1.25rem;
    font-size: 0.75rem;
}

.manifest-settings dd {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.5rem;
    color: var(--foreground-muted);
}

.device-illustration {
    display: grid;
    min-height: 11rem;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: center;
    gap: 1rem;
}

.operating-system {
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 1rem;
    font-size: 0.75rem;
    color: var(--foreground-muted);
}

.operating-system-icon {
    width: 3rem;
    height: 3rem;
    flex-shrink: 0;
    background: var(--foreground);
    mask-position: center;
    mask-repeat: no-repeat;
    mask-size: contain;
}

.detail-label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 0.5rem 0.65rem;
    font-size: 0.7rem;
    color: var(--foreground-muted);
}

.recording-illustration {
    display: flex;
    align-items: center;
    gap: 1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 1rem;
    background: var(--background);
}

.recording-thumbnail {
    display: grid;
    width: 4rem;
    height: 4rem;
    flex-shrink: 0;
    place-items: center;
    border-radius: var(--radius-sm);
    background: var(--secondary);
    color: var(--secondary-foreground);
}

.editor-pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
}

.editor-pair > div {
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 1.25rem;
    background: var(--background);
}

.editor-pair p {
    margin-block: 1rem 0.5rem;
    font-size: 0.8rem;
    font-weight: 500;
}

.editor-pair span {
    display: block;
    font-size: 0.7rem;
    line-height: 1.6;
    color: var(--foreground-muted);
}

.guest-steps {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.guest-steps li {
    display: flex;
    align-items: center;
    gap: 1rem;
    font-size: 0.8rem;
}

.guest-steps li > span {
    display: grid;
    width: 2rem;
    height: 2rem;
    flex-shrink: 0;
    place-items: center;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--background);
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: 0.7rem;
}

.tool-group-label {
    font-size: 0.7rem;
    color: var(--foreground-subtle);
}

.language-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.25rem;
}

.language-list li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.75rem;
}

.language-list img {
    width: 1.25rem;
    height: 1.25rem;
    object-fit: contain;
}

.configuration-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 2rem;
}

.configuration-option {
    border-top: 1px solid var(--border);
    padding-top: 1.5rem;
}

.template-note {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    margin-top: 2.5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 1.5rem;
    background: var(--surface);
}

.quote-panel {
    display: grid;
    grid-template-columns: 1.3fr 1fr;
    gap: 5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    padding: 4rem;
    background: radial-gradient(ellipse at top left, color-mix(in oklab, var(--accent) 7%, transparent), transparent 70%), var(--surface);
}

.quote-details {
    display: flex;
    align-self: center;
    flex-direction: column;
    gap: 1.5rem;
}

@media (max-width: 1000px) {
    .hero-intro {
        grid-template-columns: 1fr;
        gap: 2rem;
    }

    .hero-description {
        max-width: 36rem;
    }

    .feature-card,
    .feature-wide {
        grid-column: span 6;
    }

    .configuration-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .quote-panel {
        gap: 3rem;
        padding: 3rem;
    }
}

@media (max-width: 640px) {
    .hero-section {
        padding-top: 3.5rem;
    }

    .hero-intro {
        padding-bottom: 2.5rem;
    }

    .section-intro {
        align-items: flex-start;
        flex-direction: column;
        gap: 1.5rem;
        margin-bottom: 2rem;
    }

    .feature-card,
    .feature-wide {
        grid-column: 1 / -1;
    }

    .manifest-heading {
        flex-wrap: wrap;
    }

    .manifest-heading > span:last-child {
        width: 100%;
        margin-left: 0;
        padding-left: 2rem;
    }

    .editor-pair > div {
        padding: 1rem;
    }

    .configuration-grid,
    .quote-panel {
        grid-template-columns: 1fr;
    }

    .quote-panel {
        gap: 2rem;
        padding: 2rem 1.5rem;
    }
}
</style>
