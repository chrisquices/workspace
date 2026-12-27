<script setup lang="ts">
import { reactive, markRaw, onMounted, onUnmounted, defineAsyncComponent } from "vue";
import { NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuList } from "lib-strata/ui/primitives/navigation-menu";
import Feed from "@pages/Feed.vue";

const pages = reactive({
    ComfyUI: markRaw(defineAsyncComponent(function () { return import("@pages/ComfyUI.vue"); })),
    TriPlayer: markRaw(defineAsyncComponent(function () { return import("@pages/TriPlayer.vue"); })),
    AudioToVideo: markRaw(defineAsyncComponent(function () { return import("@pages/AudioToVideo.vue"); })),
    names: ["Feed", "ComfyUI", "triplayer", "audio-to-video"],
    current: "Feed",

    readLocation() {
        pages.current = pages.names.find(function (name) { return "#" + name.toLowerCase() === location.hash; }) ?? "Feed";
        document.title = "Blackbox · " + pages.current;
    },
});

pages.readLocation();
onMounted(function () { window.addEventListener("hashchange", pages.readLocation); });
onUnmounted(function () { window.removeEventListener("hashchange", pages.readLocation); });
</script>

<template>
    <header class="border-b border-border bg-background text-foreground">
        <div class="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-5 py-2 sm:px-10">
            <span class="text-sm font-semibold">Blackbox</span>

            <!-- New Tab Navigation -->
            <NavigationMenu aria-label="New tab navigation">
                <NavigationMenuList>
                    <NavigationMenuItem v-for="page in pages.names" :key="page">
                        <NavigationMenuLink :href="'#' + page.toLowerCase()" :active="pages.current === page" :aria-current="pages.current === page ? 'page' : undefined">{{ page }}</NavigationMenuLink>
                    </NavigationMenuItem>
                </NavigationMenuList>
            </NavigationMenu>
        </div>
    </header>

    <KeepAlive>
        <pages.ComfyUI v-if="pages.current === 'ComfyUI'" />
    </KeepAlive>

    <KeepAlive>
        <pages.AudioToVideo v-if="pages.current === 'audio-to-video'" />
    </KeepAlive>

    <KeepAlive>
        <pages.TriPlayer v-if="pages.current === 'triplayer'" />
    </KeepAlive>

    <Feed
        v-if="pages.current === 'Feed'"
        ref="feed"
        key="feed" />
</template>

<style></style>
