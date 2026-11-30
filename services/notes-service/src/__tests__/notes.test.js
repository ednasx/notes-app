import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import Folder from '../models/Folder.js'


// Load TEST env (separate DB + secret) BEFORE importing the app
// Anchored to THIS file's location on disk, so it resolves correctly no matter 
// which directory the test process was launched from
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../../.env.test') })

// Dynamic import AFTER dotenv so app.js initialises against the test env
const app = (await import('../app.js')).default


// A stable fake user id to own the notes this suite creates.
const testUserId = new mongoose.Types.ObjectId().toString()

// Forge a token the real authenticate middleware will accept:
// signed with the same JWT_SECRET the middleware verifies with,
// carrying { userId } because authenticate does req.userId = decoded.userId
const token = jwt.sign({ userId: testUserId }, process.env.JWT_SECRET)

// A second user, who owns folders our test user must not be able to use
const otherUserId = new mongoose.Types.ObjectId().toString()

// Helpers: call the notes API as the main test user
function createNote(body) {
    return request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${token}`)
        .send(body)
}

function updateNote(id, body) {
    return request(app)
        .put(`/api/notes/${id}`)
        .set('Authorization', `Bearer ${token}`)
        .send(body)
}


beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI)
})

afterEach(async () => {
    // Wipe every collection so each test starts from an empty DB.
    const collections = mongoose.connection.collections
    for (const key in collections) {
        await collections[key].deleteMany({})
    }
})


afterAll(async () => {
    await mongoose.connection.close()
})

describe('POST /api/notes', () => {

    it('rejects an unauthenticated request with 401', async () => {
        const res = await request(app)
            .post('/api/notes')
            .send({ title: 'No taken note'})
        
        expect(res.status).toBe(401)
        expect(res.body.error).toBe('Access token required')
    })

    it('creates a note with 201 when authenticated and valid', async () => {
        const res = await request(app)
            .post('/api/notes')
            .set('Authorization', `Bearer ${token}`)
            .send({ title: 'My first note', content: 'Hello world'})

        expect(res.status).toBe(201)
        expect(res.body.message).toBe('Note created successfully')
        expect(res.body.note.title).toBe('My first note')
        expect(res.body.note.content).toBe('Hello world')
        // The note is owned by the token's user - per-user scoping
        expect(res.body.note.userId).toBe(testUserId)
    })

    it('rejects a note with a missing title with 400', async () => {
        const res = await request(app)
            .post('/api/notes')
            .set('Authorization', `Bearer ${token}`)
            .send({ content: 'Body but no title'})

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Title is required')
    })
})

describe('Notes in folders', () => {

    it('creates a note inside one of my folders', async () => {
        const folder = await Folder.create({ userId: testUserId, name: 'Kubernetes' })

        const res = await createNote({ title: 'ClusterIP', folderId: folder._id.toString() })

        expect(res.status).toBe(201)
        expect(res.body.note.folderId).toBe(folder._id.toString())
    })

    it('puts a note without a folder in Unfiled (folderId null)', async () => {
        const res = await createNote({ title: 'Loose note' })

        expect(res.status).toBe(201)
        expect(res.body.note.folderId).toBeNull()
    })

    it('rejects a folder that belongs to another user with 404', async () => {
        const othersFolder = await Folder.create({ userId: otherUserId, name: 'Private' })

        const res = await createNote({ title: 'Sneaky', folderId: othersFolder._id.toString() })

        expect(res.status).toBe(404)
        expect(res.body.error).toBe('Folder not found')
    })

    it('rejects a badly formatted folder ID with 400', async () => {
        const res = await createNote({ title: 'Broken', folderId: 'not-an-id' })

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('Invalid folder ID format')
    })

    it('moves a note into a folder with PUT', async () => {
        const folder = await Folder.create({ userId: testUserId, name: 'Linux' })
        const note = await createNote({ title: 'chmod basics' })

        const res = await updateNote(note.body.note._id, { folderId: folder._id.toString() })

        expect(res.status).toBe(200)
        expect(res.body.note.folderId).toBe(folder._id.toString())
    })

    it('moves a note back to Unfiled with folderId null', async () => {
        const folder = await Folder.create({ userId: testUserId, name: 'Linux' })
        const note = await createNote({ title: 'chmod basics', folderId: folder._id.toString() })

        const res = await updateNote(note.body.note._id, { folderId: null })

        expect(res.status).toBe(200)
        expect(res.body.note.folderId).toBeNull()
    })

    it("rejects moving a note into another user's folder with 404", async () => {
        const othersFolder = await Folder.create({ userId: otherUserId, name: 'Private' })
        const note = await createNote({ title: 'Mine' })

        const res = await updateNote(note.body.note._id, { folderId: othersFolder._id.toString() })

        expect(res.status).toBe(404)
        expect(res.body.error).toBe('Folder not found')
    })
})
