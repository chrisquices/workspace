import type { Component } from "vue";
import { Button } from "#ui/primitives/button/index.js";
import { ContextMenuItem } from "#ui/primitives/context-menu/index.js";
import { DropdownMenuItem } from "#ui/primitives/dropdown-menu/index.js";

function control(component: Component, event: "click" | "select") {
    return {
        component: component,
        event: event,
    } as const;
}

export const actionControls = {
    button: control(Button, "click"),
    dropdownMenuItem: control(DropdownMenuItem, "select"),
    contextMenuItem: control(ContextMenuItem, "select"),
} as const;

export type ActionControlType = keyof typeof actionControls;
