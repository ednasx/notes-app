import { Router } from "express"
import authenticate from "../middleware/authenticate"
import { createFolder, getFolders, updateFolder, deleteFolder } from "../controllers/foldersController"

const router = Router()

router.post('/', authenticate, createFolder)
router.get('/', authenticate, getFolders)
router.put('/:id', authenticate, updateFolder)
router.delete('/:id', authenticate, deleteFolder)

export default router
