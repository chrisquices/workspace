export interface LocalPreferences {
    "file-tags.expanded": boolean
    "space.view-mode": "grid" | "table"
    "space.grid-size": number[]
    "space.table-size": number[]
    "spaces.sidebar-details.is-open": boolean
    "preview.sidebar-details.is-open": boolean
    "spaces.sidebar-details.collapsed-sections": string[]
    "preview.sidebar-details.collapsed-sections": string[]
    "space.expanded-folder-uids": string[]
}

export interface PreferenceDefinition<T> {
    defaultValue: T
    validate(value: unknown): value is T
}
