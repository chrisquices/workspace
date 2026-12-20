<script setup lang="ts">
import { Link, type InertiaLinkProps } from "@inertiajs/vue3";
import { Settings, type LucideIcon } from "@lucide/vue";
import { computed } from "vue";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/primitives/avatar";
import { Badge } from "@/components/primitives/badge";
import { Button } from "@/components/primitives/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/primitives/card";

const props = defineProps<{
    name: string
    description?: string | null
    type: string
    icon: LucideIcon
    profileImageUrl?: string | null
    bannerImageUrl?: string | null
    color: string
    href: NonNullable<InertiaLinkProps["href"]>
}>();

const emit = defineEmits<{ settings: [] }>();
const tone = computed(() => `var(--${props.color}, ${props.color})`);
</script>

<template>
    <Card class="h-full overflow-hidden pt-0">
        <Link :href="props.href" class="absolute inset-0 focus-visible:ring-2 focus-visible:ring-inset">
            <span class="sr-only">Open {{ props.name }}</span>
        </Link>

        <CardHeader class="etched-surface pointer-events-none h-36 content-start bg-current/20" :style="{ color: tone }">
            <img v-if="props.bannerImageUrl" :src="props.bannerImageUrl" alt="" class="absolute inset-0 size-full object-cover">

            <CardAction class="pointer-events-auto relative">
                <!-- Space settings -->
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    :aria-label="`Settings for ${props.name}`"
                    @click="emit('settings')">
                    <Settings aria-hidden="true" />
                </Button>
            </CardAction>
        </CardHeader>

        <CardContent class="pointer-events-none relative -mt-10">
            <Avatar :key="props.profileImageUrl ?? 'icon'" class="size-12 rounded-lg">
                <AvatarImage v-if="props.profileImageUrl" :src="props.profileImageUrl" alt="" />
                <AvatarFallback :style="{ color: tone }">
                    <component :is="props.icon" aria-hidden="true" />
                </AvatarFallback>
            </Avatar>

            <CardTitle>
                <span class="truncate">{{ props.name }}</span>
            </CardTitle>
            <CardDescription v-if="props.description" class="line-clamp-2 wrap-anywhere text-xs">
                {{ props.description }}
            </CardDescription>
        </CardContent>

        <CardFooter class="pointer-events-none mt-auto">
            <Badge as="span" variant="ghost" :style="{ color: tone }">
                <span class="size-1.5 rounded-full bg-current"></span>
                <span>{{ props.type }}</span>
            </Badge>
        </CardFooter>
    </Card>
</template>
