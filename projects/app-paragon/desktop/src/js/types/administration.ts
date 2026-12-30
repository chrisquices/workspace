export interface Permission {
    id: number
    name: string
    module: string
    label: string
}

export interface Role {
    id: number
    name: string
    permissions: Permission[]
}

export interface User {
    id: number
    name: string
    email: string
    roles: { id: number, name: string }[]
}
