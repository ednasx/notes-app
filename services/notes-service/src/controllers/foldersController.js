import Folder from '../models/Folder.js'
import Note from '../models/Note.js'
import { isObjectId } from '../utils/validation.js'

const MAX_NAME_LENGTH = 100

// Returns an error message if the name can't be used, otherwise null
function validateFolderName(name) {
    if (typeof name !== 'string' || name.trim() == '') {
        return 'Folder name is required'
    }

    if (name.trim().length > MAX_NAME_LENGTH) {
        return `Folder name must be ${MAX_NAME_LENGTH} characters or fewer`
    }

    return null
}

export const createFolder = async (req, res) => {
    try {
        const { name, parentId } = req.body ?? {}

        const nameError = validateFolderName(name)
        if (nameError) {
            return res.status(400).json({
                error: nameError
            })
        }

        // 2. If a parent is given, it must exist AND belong to this user
        if (parentId !== undefined && parentId !== null) {
            const parent = await Folder.findOne({ _id: parentId, userId: req.userId })

            if (!parent) {
                return res.status(404).json({
                    error: 'Parent folder not found'
                })
            }
        }

        // 3. Insert. The unique index rejects duplicates (error code 11000)
        const folder = await Folder.create({
            userId: req.userId,
            name: name.trim(),
            parentId: parentId ?? null
        })

        return res.status(201).json({
            message: 'Folder created successfully',
            folder
        })

    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({
                error: 'Invalid parent folder ID format'
            })
        }

        if (error.code === 11000) {
            return res.status(409).json({
                error: 'A folder with this name already exists here'
            })
        }

        console.error('Create folder error: ', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }   
}

export const getFolders = async (req, res) => {
    try {
        const folders = await Folder.find({ userId: req.userId })
            .collation({ locale: 'en', strength: 2 })
            .sort({ name: 1 })

        return res.status(200).json({
            folders
        })

    } catch (error) {
        console.error('Get folders error: ', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}

export const updateFolder = async (req, res) => {
    try {
        const { id } = req.params
        // Only the name is taken from the body. parentId is ignored on purpose:
        // moving folders is not supported yet.
        const { name } = req.body ?? {}

        if(!isObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid folder ID format'
            })
        }

        const nameError = validateFolderName(name)
        if (nameError) {
            return res.status(400).json({
                error: nameError
            })
        }

        const folder = await Folder.findOneAndUpdate(
            { _id: id, userId: req.userId },
            { name: name.trim() },
            { new: true, runValidators: true }
        )

        if (!folder) {
            return res.status(404).json({
                error: 'Folder not found'
            })
        }

        return res.status(200).json({
            message: 'Folder updated successfully',
            folder
        })

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                error: 'A folder with this name already exists here'
            })
        }

        console.error('Update folder error: ', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}

export const deleteFolder = async (req, res) => {
    try {
        const { id } = req.params

        if (!isObjectId(id)) {
            return res.status(400).json({
                error: 'Invalid folder ID format'
            })
        }

        const folder = await Folder.exists({ _id: id, userId: req.userId })
        if(!folder) {
            return res.status(404).json({
                error: 'Folder not found'
            })
        }

        // "Empty" = no sub-folder and no note points at this folder
        const [hasSubFolder, hasNote] = await Promise.all([
            Folder.exists({ userId: req.userId, parentId: id }),
            Note.exists({ userId: req.userId, folderId: id })
        ])

        if (hasSubFolder || hasNote) {
            return res.status(409).json({
                error: 'Folder is not empty'
            })
        }

        await Folder.deleteOne({ _id: id, userId: req.userId })

        return res.status(200).json({
            message: 'Folder deleted successfully'
        })

    } catch (error) {
        console.error('Delete folder error: ', error.message)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}
