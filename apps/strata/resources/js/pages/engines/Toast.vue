<script setup lang="ts">
import {CircleCheck, CircleX, Info} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {CodeBlock} from 'workspace-packages/ui/code-block';
import {toast} from 'workspace-packages/ui/toast';
import ComponentContent from '@/components/catalog/ComponentContent.vue';
import ComponentHeader from '@/components/catalog/ComponentHeader.vue';
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue';
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue';
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue';
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue';
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue';

const example = [
    "import { toast } from 'workspace-packages/ui/toast'",
    '',
    "toast.success('Your changes have been saved.')",
    "toast.error('Something went wrong. Please try again.')",
    "toast.info('A new version is available.')",
].join('\n');
</script>

<template>
    <div>
        <ComponentHeader>
            <ComponentHeaderTitle>Toast</ComponentHeaderTitle>
            <ComponentHeaderDescription>
                Brief feedback for actions, available anywhere in Strata.
            </ComponentHeaderDescription>
        </ComponentHeader>

        <ComponentContent>
            <ComponentItemSection>
                <ComponentItemSectionTitle>Try a toast</ComponentItemSectionTitle>
                <ComponentItemSectionExample>
                    <div class="flex flex-wrap gap-3">

                        <!-- Show success -->
                        <Button type="button" variant="success" size="default" @click="toast.success('Your changes have been saved.')">
                            <CircleCheck />
                            Show success
                        </Button>

                        <!-- Show error -->
                        <Button type="button" variant="destructive" size="default" @click="toast.error('Something went wrong. Please try again.')">
                            <CircleX />
                            Show error
                        </Button>

                        <!-- Show info -->
                        <Button type="button" variant="info" size="default" @click="toast.info('A new version is available.')">
                            <Info />
                            Show info
                        </Button>
                    </div>

                    <p class="text-sm text-foreground-muted">
                        Toasts close after five seconds. You can dismiss them sooner, or keep browsing while they remain visible.
                    </p>
                </ComponentItemSectionExample>
            </ComponentItemSection>

            <ComponentItemSection>
                <ComponentItemSectionTitle>Usage</ComponentItemSectionTitle>
                <ComponentItemSectionExample variant="bare">

                    <!-- Toast calls -->
                    <CodeBlock file-name="toast.ts" language="ts" :code="example" />
                </ComponentItemSectionExample>
            </ComponentItemSection>
        </ComponentContent>
    </div>
</template>
