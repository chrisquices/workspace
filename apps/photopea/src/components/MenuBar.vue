<script setup lang="ts">
import {Menubar, MenubarMenu, MenubarTrigger, MenubarContent, MenubarItem, MenubarSeparator, MenubarShortcut, MenubarSub, MenubarSubTrigger, MenubarSubContent} from 'workspace-packages/ui/menubar';
import type {Command} from '../catalog';
const props = defineProps<{menus: {label: string; items: Command[]}[]; execute: (id: string) => void; disabled: (id: string) => boolean; checked: (id: string) => boolean}>();
</script>
<template>
    <!-- Main menu -->
    <Menubar class="editor-menubar">
        <!-- Menu -->
        <MenubarMenu v-for="menu in props.menus" :key="menu.label">
            <MenubarTrigger>{{ menu.label }}</MenubarTrigger>

            <MenubarContent class="editor-menu" :side-offset="0">
                <template v-for="(item, index) in menu.items" :key="index">
                    <!-- Separator -->
                    <MenubarSeparator v-if="item.divider" />
                    <MenubarSub v-else-if="item.children">
                        <MenubarSubTrigger :disabled="props.disabled(item.children[0].id)">{{ item.label }}</MenubarSubTrigger>
                        <MenubarSubContent class="editor-menu">
                            <template v-for="(child, childIndex) in item.children" :key="childIndex">
                                <!-- Separator -->
                                <MenubarSeparator v-if="child.divider" />
                                <!-- Command -->
                                <MenubarItem v-else :disabled="props.disabled(child.id)" @select="props.execute(child.id)">
                                    <span>{{ child.label }}</span>
                                    <MenubarShortcut v-if="child.shortcut">{{ child.shortcut }}</MenubarShortcut>
                                </MenubarItem>
                            </template>
                        </MenubarSubContent>
                    </MenubarSub>
                    <!-- Command -->
                    <MenubarItem v-else :disabled="props.disabled(item.id)" @select="props.execute(item.id)">
                        <span class="menu-check">{{ props.checked(item.id) ? '✓' : '' }}</span>
                        <span>{{ item.label }}</span>
                        <MenubarShortcut v-if="item.shortcut">{{ item.shortcut }}</MenubarShortcut>
                    </MenubarItem>
                </template>
            </MenubarContent>
        </MenubarMenu>
    </Menubar>
</template>
