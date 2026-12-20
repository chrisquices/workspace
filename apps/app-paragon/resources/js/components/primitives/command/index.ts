import type { Ref } from "vue"
import { createContext } from "reka-ui"

export { default as Command } from "@/components/primitives/command/Command.vue"

export { default as CommandDialog } from "@/components/primitives/command/CommandDialog.vue"

export { default as CommandEmpty } from "@/components/primitives/command/CommandEmpty.vue"

export { default as CommandGroup } from "@/components/primitives/command/CommandGroup.vue"

export { default as CommandInput } from "@/components/primitives/command/CommandInput.vue"

export { default as CommandItem } from "@/components/primitives/command/CommandItem.vue"

export { default as CommandList } from "@/components/primitives/command/CommandList.vue"

export { default as CommandSeparator } from "@/components/primitives/command/CommandSeparator.vue"

export { default as CommandShortcut } from "@/components/primitives/command/CommandShortcut.vue"

export const [useCommand, provideCommandContext] = createContext<{
  allItems: Ref<Map<string, string>>
  allGroups: Ref<Map<string, Set<string>>>
  filterState: {
    search: string
    filtered: { count: number, items: Map<string, number>, groups: Set<string> }
  }
}>("Command")

export const [useCommandGroup, provideCommandGroupContext] = createContext<{
  id?: string
}>("CommandGroup")
