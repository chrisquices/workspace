import { defineComponent, h, ref } from 'vue';
import type { PropType, VNode } from 'vue';
import { Menubar, MenubarMenu, MenubarTrigger, MenubarContent, MenubarItem, MenubarSeparator, MenubarShortcut, MenubarSub, MenubarSubTrigger, MenubarSubContent } from 'workspace-packages/ui/menubar';
import type { Command } from '../catalog';

/** Build dynamic menus as direct component children, keeping their order and native menu keyboard behavior. */
export default defineComponent({
    name: 'EditorMenuBar',
    props: {
        menus: {
            type: Array as PropType<{
                label: string;
                items: Command[];
            }[]>, required: true
        },
        execute: { type: Function as PropType<(id: string) => void>, required: true },
        disabled: { type: Function as PropType<(id: string) => boolean>, required: true },
        checked: { type: Function as PropType<(id: string) => boolean>, required: true },
    },
    setup(props) {
        const openMenu = ref('');
        function updateOpenMenu(value: unknown) {
            openMenu.value = typeof value === 'string' ? value : '';
        }
        function dismissFromHeading(event: KeyboardEvent) {
            if (event.key === 'Escape' && openMenu.value) {
                event.preventDefault();
                event.stopPropagation();
                openMenu.value = '';
            }
        }
        function entry(item: Command, index: number): VNode {
            if (item.divider) {
                return h(MenubarSeparator, { key: index });
            }
            if (item.children) {
                return h(MenubarSub, { key: item.id }, {
                    default: () => [
                        h(MenubarSubTrigger, { disabled: item.children!.every(child => child.divider || props.disabled(child.id)) }, { default: () => item.label }),
                        h(MenubarSubContent, { class: 'editor-menu' }, { default: () => item.children!.map(entry) }),
                    ]
                });
            }

            return h(MenubarItem, { key: item.id, disabled: props.disabled(item.id), onSelect: () => props.execute(item.id) }, {
                default: () => [
                    h('span', { class: 'menu-check' }, props.checked(item.id) ? '✓' : ''), h('span', item.label),
                    item.shortcut ? h(MenubarShortcut, {}, { default: () => item.shortcut }) : null,
                ]
            });
        }

        return () => h(Menubar, { class: 'editor-menubar', modelValue: openMenu.value, 'onUpdate:modelValue': updateOpenMenu, onKeydownCapture: dismissFromHeading }, {
            default: () => props.menus.map(menu => h(MenubarMenu, { key: menu.label, value: menu.label }, {
                default: () => [
                    h(MenubarTrigger, {}, { default: () => menu.label }), h(MenubarContent, { class: 'editor-menu', sideOffset: 0 }, { default: () => menu.items.map(entry) }),
                ]
            }))
        });
    },
});
