import { useState } from "react"
import { Link } from "react-router-dom"
import { ChevronRight, Folder as FolderIcon, Inbox, LogOut, NotebookText } from "lucide-react"
import { useAuth } from "@/hooks/useAuth"
import { ThemeToggle } from "@/components/ThemeToggle"
import { LogoMark } from "@/components/PublicLayout"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { tagColor } from "@/lib/tagColor"
import type { FolderNode } from "@/lib/folderTree"

export interface TagCount {
    name: string
    count: number
}

// Reserved folder "id" for notes without a folder. A real ObjectId can never be this word.
export const UNFILED = "unfiled"

interface NotesSidebarProps {
    totalNotes: number
    unfiledCount: number
    folders: FolderNode[]
    tags: TagCount[]
    activeFolderId: string | null
    activeTag: string | null
}

const itemBase = "flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors"
const itemIdle = "text-muted-foreground hover:bg-secondary hover:text-foreground"
const itemActive = "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"

function SectionLabel({ children }: { children: string }) {
    return (
        <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {children}
        </p>
    )
}

interface FolderTreeItemProps {
    node: FolderNode
    depth: number
    activeFolderId: string | null
}

// One folder row, plus its children (the component calls itself for each child)
function FolderTreeItem({ node, depth, activeFolderId }: FolderTreeItemProps) {
    const [open, setOpen] = useState(true)
    const isActive = node._id === activeFolderId
    const hasChildren = node.children.length > 0

    return (
        <li>
            <div className="flex items-center" style={{ paddingLeft: depth * 14 }}>
                {hasChildren ? (
                    <button
                        type="button"
                        aria-label={open ? `Collapse ${node.name}` : `Expand ${node.name}`}
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary"
                    >
                        <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} aria-hidden="true"/>
                    </button>    
                ) : (
                    <span className="size-9 shrink-0" aria-hidden="true" />
                )}
                <Link
                    to={`/folders/${node._id}`}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(itemBase, "min-w-0 flex-1 px-2", isActive ? itemActive : itemIdle)}
                >
                    <FolderIcon 
                        className="size-4 shrink-0"
                        style={{ color: depth === 0 ? tagColor(node.name) : undefined }}
                        aria-hidden="true"
                    />
                    <span className="truncate">{node.name}</span>
                </Link>
            </div>

            {hasChildren && open && (
                <ul>
                    {node.children.map((child) => (
                        <FolderTreeItem key={child._id} node={child} depth={depth + 1} activeFolderId={activeFolderId} />
                    ))}
                </ul>
            )}
        </li>
    )
}

export function NotesSidebar({ totalNotes, unfiledCount, folders, tags, activeFolderId, activeTag }: NotesSidebarProps) {
    const { user, logout } = useAuth()
    const allActive = activeFolderId === null && activeTag === null

    return(
        <aside className="flex flex-col rounded-2xl bg-sidebar p-4 text-sidebar-foreground shadow-sm md:sticky md:top-4 md:h-[calc(100svh-2rem)] md:w-64 md:shrink-0 md:overflow-y-auto">
            <Link to="/" className="md-4 flex items-center gap-2.5 px-3 pt-1 text-base font-bold">
                <LogoMark />
                Notes App
            </Link>

            <nav aria-label="Notes" className="flex flex-col gap-1">
                <Link 
                    to="/notes"
                    aria-current={allActive ? "page" : undefined}
                    className={cn(itemBase, allActive ? itemActive : itemIdle)}
                > 
                    <NotebookText className="size-4" aria-hidden="true" />
                    All notes
                    <span className="ml-auto text-xs tabular-nums">{totalNotes}</span>
                </Link>
                <Link
                    to={`/folders/${UNFILED}`}
                    aria-current={activeFolderId === UNFILED ? "page" : undefined}
                    className={cn(itemBase, activeFolderId === UNFILED ? itemActive : itemIdle)}
                >
                    <Inbox className="size-4" aria-hidden="true" />
                    Unfiled
                    <span className="ml-auto text-xs tabular-nums">{unfiledCount}</span>
                </Link>

                {folders.length > 0 && (
                    <>
                        <SectionLabel>Folders</SectionLabel>
                        <ul className="flex flex-col gap-0.5">
                            {folders.map((node) => (
                                <FolderTreeItem key={node._id} node={node} depth={0} activeFolderId={activeFolderId} />
                            ))}
                        </ul>
                    </>
                )}

                {tags.length > 0 && <SectionLabel>Tags</SectionLabel>}
                {tags.map((tag) => {
                    const isActive = tag.name === activeTag
                    return (
                        <Link
                            key={tag.name}
                            to={`/notes?${new URLSearchParams({ tag: tag.name })}`}
                            aria-current={isActive ? "page" : undefined}
                            className={cn(itemBase, isActive ? itemActive : itemIdle)}
                        >
                            <span
                                aria-hidden="true"
                                className="size-2.5 shrink-0 rounded-[3px]"
                                style={{ backgroundColor: tagColor(tag.name) }}
                            />
                            <span className="truncate">{tag.name}</span>
                            <span className="ml-auto text-xs tabular-nums">{tag.count}</span>
                        </Link>
                    )
                })}
            </nav>

            <div className="mt-auto flex items-center gap-2 border-t pt-4 max-md:mt-4">
                <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold"
                >
                    {user?.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{user?.name}</span>
                <ThemeToggle />
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 rounded-xl"
                    aria-label="Log out"
                    onClick={logout}
                >
                    <LogOut />
                </Button>
            </div>
        </aside>
    )
}