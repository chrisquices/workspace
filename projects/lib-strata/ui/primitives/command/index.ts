import type { Ref } from "vue";
import { createContext } from "reka-ui";

export { default as Command } from "#ui/primitives/command/Command.vue";

export { default as CommandDialog } from "#ui/primitives/command/CommandDialog.vue";

export { default as CommandEmpty } from "#ui/primitives/command/CommandEmpty.vue";

export { default as CommandGroup } from "#ui/primitives/command/CommandGroup.vue";

export { default as CommandInput } from "#ui/primitives/command/CommandInput.vue";

export { default as CommandItem } from "#ui/primitives/command/CommandItem.vue";

export { default as CommandList } from "#ui/primitives/command/CommandList.vue";

export { default as CommandSeparator } from "#ui/primitives/command/CommandSeparator.vue";

export { default as CommandShortcut } from "#ui/primitives/command/CommandShortcut.vue";

export const [useCommand, provideCommandContext] = createContext<{
    allItems: Ref<Map<string, string>>
    allGroups: Ref<Map<string, Set<string>>>
    filterState: {
        search: string
        filtered: { count: number, items: Map<string, number>, groups: Set<string> }
    }
}>("Command");

export const [useCommandGroup, provideCommandGroupContext] = createContext<{
    id?: string
}>("CommandGroup");
