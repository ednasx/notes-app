import type { Folder } from "@/services/folderService"

export interface FolderNode extends Folder {
    children: FolderNode[]
}

// Flat list (each folder knows its parent) -> tree (each folder lists its children)
export function buildFolderTree(folders: Folder[]): FolderNode[] {
    // Pass 1: one node per folder, looked up by _id
    const nodes = new Map<string, FolderNode>()
    for (const f of folders) {
        nodes.set(f._id, {...f, children: [] })
    }

    // Pass 2: attach every node to its parent
    const roots: FolderNode[] = []
    for (const node of nodes.values()) {
        const parent = node.parentId ? nodes.get(node.parentId) : undefined
        if (parent) {
            parent.children.push(node)
        } else {
            // Top level, or a parent that no longer exists: show it at the top, never lose it
            roots.push(node)
        }
    }

    return roots
}

// Walk up the parent links: [Kubernetes, Networking, Services] for "Services"
export function folderPath(folders: Folder[], folderId: string): Folder[] {
    const byId = new Map(folders.map((f) => [f._id, f]))
    const path: Folder[] = []
    let current = byId.get(folderId)
    while (current && path.length < folders.length) {
        path.unshift(current)
        current = current.parentId ? byId.get(current.parentId) : undefined
    }

    return path
}