import { afterAll, afterEach, beforeAll, describe, expect, it} from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import Folder from '../models/Folder.js'
import Note from '../models/Note.js'


// Load TEST env BEFORE importing the app 
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../../.env.test') })

const app = (await import('../app.js')).default

// Two fake users: one owns the data, the other must never see or touch it 
const testUserId = new mongoose.Types.ObjectId().toString()
const otherUserId = new mongoose.Types.ObjectId().toString()
const token = jwt.sign({ userId: testUserId }, process.env.JWT_SECRET)
const otherToken = jwt.sign({ userId: otherUserId }, process.env.JWT_SECRET)

// Helper: POST /api/folders as a given user (default: the main test user)
function createFolder(body, authToken = token) {
    return request(app)
        .post('/api/folders')
        .set('Authorization', `Bearer ${authToken}`)
        .send(body)
}

function renameFolder(id, body, authToken = token) {
    return request(app)
        .put(`/api/folders/${id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(body)
}

function deleteFolder(id, authToken = token) {
    return request(app)
        .delete(`/api/folders/${id}`)
        .set('Authorization', `Bearer ${authToken}`)
}

function listFolders(authToken = token) {
    return request(app)
        .get('/api/folders')
        .set('Authorization', `Bearer ${authToken}`)
}

beforeAll(async () => {
    // Own database for this file, so it can't clash with notes.test.js
    await mongoose.connect(process.env.MONGODB_URI, { dbName: 'notesdb_test_folders' })
    // Wait until the unique index exists, or the duplicate test could pass by luck
    await Folder.init()
})

afterEach(async () => {
    const collections = mongoose.connection.collections
    for (const key in collections) {
        await collections[key].deleteMany({})
    }
})

afterAll(async () => {
    await mongoose.connection.close()
})

describe('POST /api/folders', () => {

    it('rejects an unauthenticated request with 401', async () => {
        const res = await request(app)
            .post('/api/folders')
            .send({ name: 'No token' })
        
        expect(res.status).toBe(401)
        expect(res.body.error).toBe('Access token required')
    })

    it('creates a top-level folder with 201', async () => {
        const res = await createFolder({ name: '  Kubernetes  '})

        expect(res.status).toBe(201)
        expect(res.body.message).toBe('Folder created successfully')
        expect(res.body.folder.name).toBe('Kubernetes')     // trimmed
        expect(res.body.folder.parentId).toBeNull()         // top-level
        expect(res.body.folder.userId).toBe(testUserId)     // owned by the token's user
    })

    it.each([
        [''],
        ['  '],
        [undefined],
        [123]
    ])('rejects the folder name %p with 400', async (name) => {
        const res = await createFolder({ name })

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Folder name is required')
    })

    it('creates a sub-folder inside one of my folders', async() => {
        const parent = await createFolder({ name: 'Kubernetes' })
        const res = await createFolder({ name: 'Networking', parentId: parent.body.folder._id })

        expect(res.status).toBe(201)
        expect(res.body.folder.parentId).toBe(parent.body.folder._id)
    })

    it('rejects a parent folder that belongs to another user with 404', async () => {
        const othersFolder = await createFolder({ name: 'Private' }, otherToken)
        const res = await createFolder({ name: 'Sneaky', parentId: othersFolder.body.folder._id })

        expect(res.status).toBe(404)
        expect(res.body.error).toBe('Parent folder not found')
    })

    it('rejects a badly formatted parent ID with 400', async () => {
        const res = await createFolder({ name: 'Broken', parentId: 'not-an-id' })

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Invalid parent folder ID format')
    })

    it('rejects a duplicate name in the same place with 409 (ignoring case)', async () => {
        await createFolder({ name: 'Kubernetes' })
        const res = await createFolder({ name: 'kubernetes' })

        expect(res.status).toBe(409)
        expect(res.body.error).toBe('A folder with this name already exists here')
    })

    it('allows the same name under different parents', async () => {
        const k8s = await createFolder({ name: 'Kubernetes' })
        const linux = await createFolder({ name: 'Linux' })

        const first = await createFolder({ name: 'Basics', parentId: k8s.body.folder._id })
        const second = await createFolder({ name: 'Basics', parentId: linux.body.folder._id })

        expect(first.status).toBe(201)
        expect(second.status).toBe(201)
    })

    it('allows two users to use the same name', async () => {
        await createFolder({ name: 'Kubernetes' })
        const res = await createFolder({ name: 'Kubernetes' }, otherToken)

        expect(res.status).toBe(201)
    })

    it('rejects a folder name longer than 100 characters with 400', async () => {
        const res = await createFolder({ name: 'a'.repeat(101) })

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Folder name must be 100 characters or fewer')
    })
})

describe('GET /api/folders', () => {

    it('returns only my folders, as a flat list sorted by name', async () => {
        const k8s = await createFolder({ name: 'Kubernetes' })
        await createFolder({ name: 'Networking', parentId: k8s.body.folder._id })
        await createFolder({ name: 'Private'}, otherToken)

        const res = await request(app)
            .get('/api/folders')
            .set('Authorization', `Bearer ${token}`)
        
        expect(res.status).toBe(200)
        expect(res.body.folders.map((f) => f.name)).toEqual(['Kubernetes', 'Networking'])
        expect(res.body.folders.every((f) => f.userId === testUserId)).toBe(true)
    })
})

describe('PUT /api/folders/:id (rename)', () => {

    it('renames one of my folders with 200', async () => {
        const folder = await createFolder({ name: 'Kubernets' })

        const res = await renameFolder(folder.body.folder._id, { name: '  Kubernetes  '})

        expect(res.status).toBe(200)
        expect(res.body.message).toBe('Folder updated successfully')
        expect(res.body.folder.name).toBe('Kubernetes')
    })

    it('rejects an empty new name with 400', async () => {
        const folder = await createFolder({ name: 'Kubernetes' })

        const res = await renameFolder(folder.body.folder._id, { name: '  '})

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Folder name is required')
    })

    it('rejects renaming to a name already used in the same place with 409', async () => {
        await createFolder({ name: 'Linux' })
        const folder = await createFolder({ name: 'Kubernetes' })

        const res = await renameFolder(folder.body.folder._id, { name: 'LINUX' })

        expect(res.status).toBe(409)
        expect(res.body.error).toBe('A folder with this name already exists here')
    })

    it('does not move a folder: parentId in the body is ignored', async () => {
        const target = await createFolder({ name: 'Target' })
        const folder = await createFolder({ name: 'Kubernetes' })

        const res = await renameFolder(folder.body.folder._id, {
            name: 'K8s',
            parentId: target.body.folder._id
        })

        expect(res.status).toBe(200)
        expect(res.body.folder.name).toBe('K8s')
        expect(res.body.folder.parentId).toBeNull()
    })

    it("returns 404 for another user's folder", async () => {
        const othersFolder = await createFolder({ name: 'Private' }, otherToken)

        const res = await renameFolder(othersFolder.body.folder._id, { name: 'Hacked' })

        expect(res.status).toBe(404)
        expect(res.body.error).toBe('Folder not found')
    })

    it('rejects a badly formatted folder ID with 400', async () => {
        const res = await renameFolder('not-an-id', { name: 'Anything' })

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Invalid folder ID format')
    })
})

describe('DELETE /api/folder/:id', () => {
    
    it('deletes an empty folder with 200', async () => {
        const folder = await createFolder({ name: 'Old stuff' })

        const res = await deleteFolder(folder.body.folder._id)
        
        expect(res.status).toBe(200)
        expect(res.body.message).toBe('Folder deleted successfully')

        const list = await listFolders()
        expect(list.body.folders).toHaveLength(0)
    })

    it('refuses to delete a folder that has a sub-folder with 409', async () => {
        const parent = await createFolder({ name: 'Kubernetes' })
        await createFolder({ name: 'Networking', parentId: parent.body.folder._id })

        const res = await deleteFolder(parent.body.folder._id)

        expect(res.status).toBe(409)
        expect(res.body.error).toBe('Folder is not empty')
    })

    it('refuses to delete a folder that has a note with 409', async () => {
        const folder = await createFolder({ name: 'Kubernetes' })
        await Note.create({ userId: testUserId, title: 'ClusterIP', folderId: folder.body.folder._id })

        const res = await deleteFolder(folder.body.folder._id)

        expect(res.status).toBe(409)
        expect(res.body.error).toBe('Folder is not empty')
    })

    it("returns 404 for another user's folder and leaves it in place", async () => {
        const othersFolder = await createFolder({ name: 'Private' }, otherToken)
        
        const res = await deleteFolder(othersFolder.body.folder._id)

        expect(res.status).toBe(404)
        expect(res.body.error).toBe('Folder not found')

        const theirList = await listFolders(otherToken)
        expect(theirList.body.folders).toHaveLength(1)
    })

    it('rejects a badly formatted folder ID with 400', async () => {
        const res = await deleteFolder('not-an-id')

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Invalid folder ID format')
    })
})