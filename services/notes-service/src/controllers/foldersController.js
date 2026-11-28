import Folder from '../models/Folder'

const MAX_NAME_LENGTH = 100

export const createFolder = async (req, res) => {
    try {
        const { name, parentId } = req.body ?? {}

        // 1. Validate the name (type first, then content)
        if (typeof name !== 'string' || name.trim() === '') {
            return res.status(400).json({
                error: 'Folder name is required'
            })
        }

        if (name.trim().length > MAX_NAME_LENGTH) {
            return res.status(400).json({
                error: `Folder name must be ${MAX_NAME_LENGTH} characters or fewer`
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