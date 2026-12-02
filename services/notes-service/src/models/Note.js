import mongoose from 'mongoose'

const noteSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: true,
            index: true
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200
        },
        content: {
            type: String,
            default: ''
        },
        tags: {
            type: [String],
            default: []
        },
        folderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Folder',
            default: null
        }
    },
    {
        timestamps: true
    }
)

// Fast lookup of "notes of this user in this folder" (used by the folder delete check)
noteSchema.index({ userId: 1, folderId: 1 })

const Note = mongoose.model('Note', noteSchema)

export default Note