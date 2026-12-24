import type { InjectionKey, Ref } from "vue";
import type { InputVariants } from "#ui/primitives/input/index.js";

export const inputGroupSizeKey = Symbol("inputGroupSize") as InjectionKey<Ref<InputVariants["size"]>>;
