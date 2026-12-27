export interface ActiveTab {
    id?: number
    url?: string
    windowId: number
    active: boolean
}

export interface TabChange {
    url?: string
    status?: string
}
