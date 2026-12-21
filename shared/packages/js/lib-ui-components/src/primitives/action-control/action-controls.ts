import { Button } from "workspace-packages/ui/button";
import { ContextMenuItem } from "workspace-packages/ui/context-menu";
import { DropdownMenuItem } from "workspace-packages/ui/dropdown-menu";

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
