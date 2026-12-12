export function byId<T extends HTMLElement = HTMLElement>(id: string) {
    return document.getElementById(id) as T
}

export const button = (id: string) => byId<HTMLButtonElement>(id)

let timeout: number
export function notify(message: string) {
    const notice = byId("notice")
    notice.textContent = message
    notice.hidden = false
    clearTimeout(timeout)
    timeout = window.setTimeout(() => notice.hidden = true, 3500)
}
