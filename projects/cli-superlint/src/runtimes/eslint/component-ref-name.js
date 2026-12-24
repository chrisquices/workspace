import { camelize } from "@vue/shared";

export function componentRefName(component) {
    const name = camelize(component.replaceAll(".", "-"));

    return name.replace(/^[A-Z]+(?=[A-Z][a-z]|$)|^[A-Z]/u, function (prefix) { return (prefix.toLowerCase()); });
}

export function matchesComponentRef(name, base) {
    return name === base || (name.startsWith(base) && /^[A-Z][A-Za-z0-9]*$/u.test(name.slice(base.length)));
}
