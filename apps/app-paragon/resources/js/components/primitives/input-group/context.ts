import type { InjectionKey, Ref } from "vue"
import type { InputVariants } from "@/components/primitives/input"

export const inputGroupSizeKey = Symbol("inputGroupSize") as InjectionKey<Ref<InputVariants["size"]>>
