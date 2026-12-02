import mongoose from 'mongoose'

const folderSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: true
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },
        // null = top level folder. Otherwise, the _id of the parent folder
        parentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Folder',
            default: null
        }
    },
    {
        timestamps: true
    }
)

// No two folders with the same name in the same place, for the same user.
// collation strength 2 = compare ignoring case ("Kubernetes" == "kubernetes").
folderSchema.index(
    { userId: 1, parentId: 1, name: 1 },
    { unique: true, collation: { locale: 'en', strength: 2 }}
)

const Folder = mongoose.model('Folder', folderSchema)

export default Folder