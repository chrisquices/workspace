import type { Component } from "vue";
import { Button } from "../button/index.js";
import { ContextMenuItem } from "../context-menu/index.js";
import { DropdownMenuItem } from "../dropdown-menu/index.js";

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
