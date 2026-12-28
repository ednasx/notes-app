import { request } from "@/services/apiRequest";

// The shape of a folder as the backend returns it
export interface Folder {
    _id: string
    userId: string
    name: string
    parentId: string | null
    createdAt: string
    updatedAt: string
}

export function getFoldersRequest(accessToken: string) {
    return request("GET", "/api/folders", accessToken)
}

export function createFolderRequest(accessToken: string, folder: { name: string; parentId: string | null }) {
    return request("POST", "/api/folders", accessToken, folder)
}

export function renameFolderRequest(accessToken: string, id: string, name: string) {
    return request("PUT", `/api/folders/${id}`, accessToken, { name })
}

export function deleteFolderRequest(accessToken: string, id: string) { 
    return request("DELETE", `/api/folders/${id}`, accessToken)
}
