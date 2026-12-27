<script setup lang="ts">
import { onUnmounted, reactive } from "vue";
import { GridItem, GridItemContent, GridItemAction, GridItemActionRemove, GridItemLabel } from "lib-strata/ui/primitives/grid";
import { Popover, PopoverTrigger, PopoverContent } from "lib-strata/ui/primitives/popover";
import { Button } from "lib-strata/ui/primitives/button";

const props = defineProps<{
    preview: string
    name: string
    role: string
    index: number
    count: number
}>();

const emit = defineEmits<{ remove: [], move: [destination: number] }>();

const popover = reactive({
    open: false,
    hovering: false,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,

    show() {
        popover.hovering = true;

        clearTimeout(popover.timer);

        popover.open = true;
    },

    scheduleClose() {
        clearTimeout(popover.timer);

        popover.hovering = false;
        popover.timer = setTimeout(function () { popover.open = false; }, 180);
    },

    move(destination: number) {
        popover.open = false;

        emit("move", destination);
    },
});

onUnmounted(function () { clearTimeout(popover.timer); });
</script>

<template>
    <GridItem class="aspect-square self-start">

        <!-- Keyframe Preview -->
        <GridItemContent aspect="square">

            <!-- Move Keyframe -->
            <Popover v-model:open="popover.open">
                <PopoverTrigger class="block size-full" :aria-label="'Move ' + props.name" @pointerenter="event => event.pointerType === 'mouse' && popover.show()" @pointerleave="popover.scheduleClose">
                    <img :src="props.preview" :alt="props.name" class="size-full object-cover">
                </PopoverTrigger>

                <PopoverContent side="bottom" class="grid w-44 gap-1" @open-auto-focus="event => { if (popover.hovering) event.preventDefault() }" @pointerenter="popover.show" @pointerleave="popover.scheduleClose">
                    <template v-if="role === 'Intermediate frame' && count > 3">

                        <!-- Move Earlier -->
                        <Button type="button" variant="ghost" size="sm" class="justify-start" :disabled="index === 1" @click.stop="popover.move(index - 1)">
                            <span>Move Earlier</span>
                        </Button>

                        <!-- Move Later -->
                        <Button type="button" variant="ghost" size="sm" class="justify-start" :disabled="index === count - 2" @click.stop="popover.move(index + 1)">
                            <span>Move Later</span>
                        </Button>
                    </template>

                    <!-- First Frame -->
                    <Button type="button" variant="ghost" size="sm" class="justify-start" :disabled="index === 0" @click.stop="popover.move(0)">
                        <span>First Frame</span>
                    </Button>

                    <!-- Intermediate Frame -->
                    <Button type="button" variant="ghost" size="sm" class="justify-start" :disabled="role === 'Intermediate frame' || count < 3" @click.stop="popover.move(index === 0 ? 1 : count - 2)">
                        <span>Intermediate Frame</span>
                    </Button>

                    <!-- Last Frame -->
                    <Button type="button" variant="ghost" size="sm" class="justify-start" :disabled="index === count - 1" @click.stop="popover.move(count - 1)">
                        <span>Last Frame</span>
                    </Button>
                </PopoverContent>
            </Popover>
        </GridItemContent>

        <!-- Frame Role -->
        <GridItemLabel variant="overlay">{{ role }}</GridItemLabel>

        <!-- Remove Frame -->
        <GridItemAction>
            <GridItemActionRemove :aria-label="'Remove ' + props.name" @click.stop="emit('remove')" />
        </GridItemAction>
    </GridItem>
</template>

<style></style>
