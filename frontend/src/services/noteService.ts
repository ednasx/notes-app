import { request } from "@/services/apiRequest"

// The shape of a note as it comes back from the backend
export interface Note {
    _id: string
    title: string
    content: string
    userId: string
    tags: string[]
    folderId?: string | null
    createdAt: string
    updatedAt: string
}

// The shape of what we send when creating or updating a note
interface NotePayload {
    title: string
    content: string
    tags: string[]
}

export function getNotesRequest(accessToken: string) {
    return request("GET", "/api/notes", accessToken)
}

export function getNoteByIdRequest(accessToken: string, id: string) {
    return request("GET", `/api/notes/${id}`, accessToken)
}

export function createNoteRequest(accessToken: string, note: NotePayload) {
    return request("POST", "/api/notes", accessToken, note)
}

export function updateNoteRequest(accessToken: string, id: string, note: NotePayload) {
    return request("PUT", `/api/notes/${id}`, accessToken, note)
}

export function deleteNoteRequest(accessToken: string, id: string) {
    return request("DELETE", `/api/notes/${id}`, accessToken)
}