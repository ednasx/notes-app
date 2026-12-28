import type { Folder } from "@/services/folderService"

// TEMPORARY fake data until the folders API is deployed 
const mockId = (n: number) => n.toString(16).padStart(24, "0")
const at = "2026-12-01T00:00:00.000Z"

function folder(n: number, name: string, parent: number | null): Folder {
    return { _id: mockId(n), userId: "mock", name, parentId: parent ? mockId(parent) : null, createdAt: at, updatedAt: at}
}

// Sorted by name, like GET /api/folders returns them
export const MOCK_FOLDERS: Folder[] = [
    folder(6, "AWS", null),
    folder(1, "Kubernetes", null),
    folder(5, "Linux", null),
    folder(2, "Networking", 1),
    folder(3, "Services", 2),
    folder(4, "Storage", 1)
]
