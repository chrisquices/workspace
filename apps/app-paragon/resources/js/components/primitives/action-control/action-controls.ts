import { Button } from "@/components/primitives/button";
import { ContextMenuItem } from "@/components/primitives/context-menu";
import { DropdownMenuItem } from "@/components/primitives/dropdown-menu";

export const actionControls = {
    button: {
        component: Button,
        event: "click",
    },
    dropdownMenuItem: {
        component: DropdownMenuItem,
        event: "select",
    },
    contextMenuItem: {
        component: ContextMenuItem,
        event: "select",
    },
} as const;

export type ActionControlType = keyof typeof actionControls;
