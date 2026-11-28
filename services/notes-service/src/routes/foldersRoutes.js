import { Router } from "express"
import authenticate from "../middleware/authenticate"
import { createFolder, getFolders } from "../controllers/foldersController"

const router = Router()

router.post('/', authenticate, createFolder)
router.get('/', authenticate, getFolders)

export default router
