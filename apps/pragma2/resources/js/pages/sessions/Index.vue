<script setup lang="ts">
import {computed, ref} from 'vue';
import {Head, Link} from '@inertiajs/vue3';
import {ArrowRight, Check, Download, FolderCog, Globe2, CircleDot, Terminal, Video, X} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {Card, CardContent, CardFooter, CardHeader, CardTitle} from 'workspace-packages/ui/card';
import {Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldTitle} from 'workspace-packages/ui/field';
import {Input} from 'workspace-packages/ui/input';
import {Switch} from 'workspace-packages/ui/switch';
import {Tooltip, TooltipContent, TooltipProvider, TooltipTrigger} from 'workspace-packages/ui/tooltip';
import {Separator} from 'workspace-packages/ui/separator';
import {workspace} from '@/routes';
import pythonIcon from '../../../img/Python.svg';
import javascriptIcon from '../../../img/JavaScript.svg';
import typescriptIcon from '../../../img/TypeScript.svg';
import phpIcon from '../../../img/PHP.svg';
import javaIcon from '../../../img/Java.svg';
import vueIcon from '../../../img/Vue.js.svg';
import reactIcon from '../../../img/React.svg';
import svelteIcon from '../../../img/Svelte.svg';

type Environment = {
    name: string;
    category: 'Language' | 'Frontend';
    icon: string;
};

const currentStep = ref<1 | 2 | 3>(1);
const selectedTemplate = ref('No template');
const sessionTemplates = [
    'No template',
    'Code Playground',
    'Pair Programming',
    'Code Review',
    'Interview Practice',
    'Bug Hunt',
    'Guided Workshop',
];
const sessionName = ref('');
const selectedEnvironment = ref('Python');
const videoCallsEnabled = ref(true);
const terminalAccessEnabled = ref(true);
const networkAccessEnabled = ref(false);
const fileSystemManagementEnabled = ref(true);
const fileSystemDownloadsEnabled = ref(true);
const recordSessionEnabled = ref(false);
const configurationSummary = computed(function () {
    return [
        {label: 'Enable video calls', enabled: videoCallsEnabled.value},
        {label: 'Enable terminal access', enabled: terminalAccessEnabled.value},
        {label: 'Enable network access', enabled: networkAccessEnabled.value},
        {label: 'Enable file system access', enabled: fileSystemManagementEnabled.value},
        {label: 'Enable downloads', enabled: fileSystemDownloadsEnabled.value},
        {label: 'Record session', enabled: recordSessionEnabled.value},
    ];
});

const environments: Environment[] = [
    {name: 'Python', category: 'Language', icon: pythonIcon},
    {name: 'JavaScript', category: 'Language', icon: javascriptIcon},
    {name: 'TypeScript', category: 'Language', icon: typescriptIcon},
    {name: 'PHP', category: 'Language', icon: phpIcon},
    {name: 'Java', category: 'Language', icon: javaIcon},
    {name: 'Vue', category: 'Frontend', icon: vueIcon},
    {name: 'React', category: 'Frontend', icon: reactIcon},
    {name: 'Svelte', category: 'Frontend', icon: svelteIcon},
];

const selectedEnvironmentIcon = computed(function (): string | undefined {
    return environments.find(function (environment) {
        return environment.name === selectedEnvironment.value;
    })?.icon;
});

function nextStep(): void {
    if (currentStep.value === 1) {
        currentStep.value = 2;
    } else if (currentStep.value === 2) {
        currentStep.value = 3;
    }
}

function previousStep(): void {
    if (currentStep.value === 3) {
        currentStep.value = 2;
    } else if (currentStep.value === 2) {
        currentStep.value = 1;
    }
}

function selectTemplate(template: string): void {
    selectedTemplate.value = template;
}

function selectEnvironment(environment: string): void {
    selectedEnvironment.value = environment;
}
</script>
<template>
    <Head>
        <title>Create a session</title>
    </Head>
    <main class="flex h-full min-h-0 w-full items-center justify-center overflow-hidden p-4 sm:p-6">

        <!-- Create a New Session -->
        <Card class="h-[52rem] max-h-full w-full max-w-4xl gap-0 overflow-hidden py-0">
            <CardHeader class="shrink-0 h-20">
                <CardTitle>{{ currentStep === 1 ? 'Select a session template' : currentStep === 2 ? 'Session details' : 'Session summary' }}</CardTitle>
            </CardHeader>

            <CardContent class="block min-h-0 flex-1 overflow-y-auto">
                <section v-show="currentStep === 1" class="space-y-6">
                    <div>
                        <div class="grid grid-cols-6 gap-2 sm:gap-4">
                        <template v-for="template in sessionTemplates" :key="template">

                            <!-- Session template -->
                            <Button type="button" :variant="selectedTemplate === template ? 'secondary' : 'outline'" size="default" class="relative h-auto! w-full min-w-0 aspect-square flex-col whitespace-normal break-words p-1 text-center text-[10px] sm:p-2 sm:text-xs" @click="selectTemplate(template)">
                                <span>{{ template }}</span>
                                <Check v-if="selectedTemplate === template" class="absolute right-3 top-3 size-4 text-accent"/>
                            </Button>
                        </template>
                        </div>
                    </div>
                </section>

                <div v-show="currentStep === 2" class="grid items-start gap-6 md:grid-cols-2">
                    <section class="min-w-0 space-y-7">
                        <FieldGroup>

                            <!-- Session Name -->
                            <Field orientation="vertical" :data-invalid="false">
                                <FieldLabel for="session-name">Session Name</FieldLabel>
                                <FieldContent>

                                    <!-- Session name input -->
                                    <Input
                                        id="session-name"
                                        type="text"
                                        v-model="sessionName"
                                        placeholder="Introduction to Python"/>
                                </FieldContent>
                            </Field>
                        </FieldGroup>

                        <FieldGroup>

                            <!-- Coding environment -->
                            <Field orientation="vertical">
                                <FieldContent>
                                    <FieldTitle>Environment</FieldTitle>

                                    <div
                                        class="grid grid-cols-2 gap-2">
                                        <template
                                            v-for="environment in environments"
                                            :key="environment.name">

                                            <!-- Select coding environment -->
                                            <Button type="button" :variant="selectedEnvironment === environment.name ? 'secondary': 'outline'" size="default" class="relative h-15! justify-start gap-3"
                                                    @click="selectEnvironment(environment.name,)">
                                                <img :src="environment.icon" alt="" class="size-5 shrink-0 object-contain"/>
                                                <span
                                                    class="flex flex-col items-start gap-0.5">
                                                <span
                                                    class="text-xs font-medium">
                                                    {{ environment.name }}
                                                </span>
                                            </span>
                                                <Check
                                                    v-if="selectedEnvironment === environment.name"
                                                    class="absolute top-6 right-4 size-3 text-accent"/>
                                            </Button>
                                        </template>
                                    </div>
                                </FieldContent>
                            </Field>
                        </FieldGroup>
                    </section>

                    <section class="min-w-0">
                        <TooltipProvider>
                        <FieldGroup>

                            <!-- Configuration -->
                            <Field orientation="vertical">
                                <FieldContent>
                                    <FieldTitle>Configuration</FieldTitle>
                                    <FieldDescription>Control how participants can collaborate and use their workspace.</FieldDescription>
                                </FieldContent>
                            </Field>

                            <!-- Enable videocalls -->
                            <Field orientation="horizontal" class="bg-surface p-4 rounded-xl">
                                <Video class="size-4 text-foreground-muted mt-0.5"/>
                                <FieldContent>
                                    <!-- Allow participants to use voice & video. -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <FieldTitle tabindex="0" class="w-fit cursor-help">Enable video calls</FieldTitle>
                                        </TooltipTrigger>

                                        <TooltipContent>Allow participants to use voice & video.</TooltipContent>
                                    </Tooltip>
                                </FieldContent>
                                <Switch v-model="videoCallsEnabled"/>
                            </Field>

                            <!-- Enable terminal access -->
                            <Field orientation="horizontal" class="bg-surface p-4 rounded-xl">
                                <Terminal class="size-4 text-foreground-muted mt-0.5"/>
                                <FieldContent>
                                    <!-- Allow participants to directly type and run commands. -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <FieldTitle tabindex="0" class="w-fit cursor-help">Enable terminal access</FieldTitle>
                                        </TooltipTrigger>

                                        <TooltipContent>Allow participants to directly type and run commands.</TooltipContent>
                                    </Tooltip>
                                </FieldContent>
                                <Switch v-model="terminalAccessEnabled"/>
                            </Field>

                            <!-- Enable network access -->
                            <Field orientation="horizontal" class="bg-surface p-4 rounded-xl">
                                <Globe2 class="size-4 text-foreground-muted mt-0.5"/>
                                <FieldContent>
                                    <!-- Allow participants to access the internet. -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <FieldTitle tabindex="0" class="w-fit cursor-help">Enable network access</FieldTitle>
                                        </TooltipTrigger>

                                        <TooltipContent>Allow participants to access the internet.</TooltipContent>
                                    </Tooltip>
                                </FieldContent>
                                <Switch v-model="networkAccessEnabled"/>
                            </Field>

                            <!-- Enable file system access -->
                            <Field orientation="horizontal" class="bg-surface p-4 rounded-xl">
                                <FolderCog class="size-4 text-foreground-muted mt-0.5"/>
                                <FieldContent>
                                    <!-- Allow participants to manage workspace files. -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <FieldTitle tabindex="0" class="w-fit cursor-help">Enable file system access</FieldTitle>
                                        </TooltipTrigger>

                                        <TooltipContent>Allow participants to manage workspace files.</TooltipContent>
                                    </Tooltip>
                                </FieldContent>
                                <Switch v-model="fileSystemManagementEnabled"/>
                            </Field>

                            <!-- Enable downloads -->
                            <Field orientation="horizontal" class="bg-surface p-4 rounded-xl">
                                <Download class="size-4 text-foreground-muted mt-0.5"/>
                                <FieldContent>
                                    <!-- Allow participants to download workspace files. -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <FieldTitle tabindex="0" class="w-fit cursor-help">Enable downloads</FieldTitle>
                                        </TooltipTrigger>

                                        <TooltipContent>Allow participants to download workspace files.</TooltipContent>
                                    </Tooltip>
                                </FieldContent>
                                <Switch v-model="fileSystemDownloadsEnabled"/>
                            </Field>
                            <!-- Record session -->
                            <Field orientation="horizontal" class="bg-surface p-4 rounded-xl">
                                <CircleDot class="size-4 text-foreground-muted mt-0.5"/>
                                <FieldContent>

                                    <!-- Record the host's view of the session so participants can review it later. -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <FieldTitle tabindex="0" class="w-fit cursor-help">Record session</FieldTitle>
                                        </TooltipTrigger>

                                        <TooltipContent>Record the host's view of the session so participants can review it later.</TooltipContent>
                                    </Tooltip>
                                </FieldContent>

                                <!-- Record session -->
                                <Switch v-model="recordSessionEnabled"/>
                            </Field>
                        </FieldGroup>
                        </TooltipProvider>

                    </section>
                </div>
                <section v-if="currentStep === 3" class="space-y-6">
                    <dl class="grid gap-6 sm:grid-cols-2">
                        <div class="space-y-2">
                            <dt class="text-sm text-foreground-muted">Session name</dt>
                            <dd class="break-words font-semibold">{{ sessionName || 'Unnamed session' }}</dd>
                        </div>
                        <div class="space-y-2">
                            <dt class="text-sm text-foreground-muted">Environment</dt>
                            <dd class="flex items-center gap-3 font-semibold">
                                <img :src="selectedEnvironmentIcon" alt="" class="size-5 object-contain"/>
                                {{ selectedEnvironment }}
                            </dd>
                        </div>
                    </dl>

                    <!-- Separator -->
                    <Separator/>

                    <div class="space-y-4">
                        <h2 class="font-semibold">Configuration</h2>
                        <ul class="space-y-3">
                            <li v-for="configuration in configurationSummary" :key="configuration.label" class="flex items-center gap-3" :class="[configuration.enabled ? 'text-success' : 'text-foreground-muted']">
                                <Check v-if="configuration.enabled" class="size-4 shrink-0"/>
                                <X v-else class="size-4 shrink-0"/>
                                <span>{{ configuration.label }}</span>
                            </li>
                        </ul>
                    </div>
                </section>
            </CardContent>

            <CardFooter class="shrink-0 flex-col items-stretch gap-4 pb-6">
                <!-- Separator -->
                <Separator/>

                <div class="flex items-center justify-end gap-2">
                    <div class="flex items-center gap-2">

                        <!-- Back -->
                        <Button v-if="currentStep > 1" type="button" variant="ghost" size="default" @click="previousStep">
                            Back
                        </Button>

                        <!-- Continue -->
                        <Button v-if="currentStep < 3" type="button" variant="primary" size="default" @click="nextStep">
                            Continue
                            <ArrowRight/>
                        </Button>

                        <!-- Start session -->
                        <Button v-else type="button" variant="primary" size="default" as-child>
                            <Link :href="workspace().url">
                                Start session
                                <ArrowRight/>
                            </Link>
                        </Button>
                    </div>
                </div>
            </CardFooter>
        </Card>
    </main>
</template>
