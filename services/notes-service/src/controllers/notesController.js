import Note from '../models/Note.js'
import Folder from '../models/Folder.js'

const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i

// Checks a folderId sent by the client 
// Returns a null if it's fine (no folder = Unfiled, or a folder this user owns),
// otherwise { status, error } describing what to send back.
async function checkFolder(folderId, userId) {
    if (folderId === undefined || folderId === null) {
        return null
    }

    if (typeof folderId !== 'string' || !OBJECT_ID_PATTERN.test(folderId)) {
        return { status: 400, error: 'Invalid folder ID format'}
    }

    const folder = await Folder.exists({ _id: folderId, userId })
    if (!folder) {
        return { status: 404, error: 'Folder not found' }
    }

    return null
}

export const createNote = async (req, res) => {
    try {
        const { title, content, tags, folderId } = req.body

        if (!title || title.trim() === '') {
            return res.status(400).json({
                error: 'Title is required'
            })
        }

        const folderProblem = await checkFolder(folderId, req.userId)
        if (folderProblem) {
            return res.status(folderProblem.status).json({ error: folderProblem.error })
        }

        const note = await Note.create({
            userId: req.userId,
            title,
            content,
            tags,
            folderId: folderId ?? null
        })

        return res.status(201).json({
            message: 'Note created successfully',
            note
        })

    } catch (error) {
        console.error('Create note error:', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}

export const getAllNotes = async (req, res) => {
    try {
        const notes = await Note.find({ userId: req.userId }).sort({ createdAt: -1 })

        return res.status(200).json({
            notes
        })

    } catch (error) {
        console.error('Get all notes error:', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}

export const getNoteById = async (req, res) => {
    try {
        const note = await Note.findOne({ _id: req.params.id, userId: req.userId })

        if (!note) {
            return res.status(404).json({
                error: 'Note not found'
            })
        }

        return res.status(200).json({
            note
        })

    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({
                error: 'Invalid note ID format'
            })
        }

        console.error('Get note error:', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}

export const updateNote = async (req, res) => {
    try {
        const { title, content, tags, folderId } = req.body

        if (title !== undefined && title.trim() === '') {
            return res.status(400).json({
                error: 'Title cannot be empty'
            })
        }

        const updates = {}
        if (title !== undefined) updates.title = title
        if (content !== undefined) updates.content = content
        if (tags !== undefined) updates.tags = tags
        if (folderId !== undefined) updates.folderId = folderId

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                error: 'No fields provided to update'
            })
        }

        const folderProblem = await checkFolder(folderId, req.userId) 
        if (folderProblem) {
            return res.status(folderProblem.status).json({ error: folderProblem.error })
        }

        const note = await Note.findOneAndUpdate(
            { _id: req.params.id, userId: req.userId },
            updates,
            { new: true, runValidators: true }
        )

        if (!note) {
            return res.status(404).json({
                error: 'Note not found'
            })
        }

        return res.status(200).json({
            message: 'Note updated successfully',
            note
        })

    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({
                error: 'Invalid note ID format'
            })
        }

        console.error('Update note error:', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}

export const deleteNote = async (req, res) => {
    try {
        const note = await Note.findOneAndDelete({ _id: req.params.id, userId: req.userId })

        if (!note) {
            return res.status(404).json({
                error: 'Note not found'
            })
        }

        return res.status(200).json({
            message: 'Note deleted successfully'
        })

    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({
                error: 'Invalid note ID format'
            })
        }

        console.error('Delete note error:', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}