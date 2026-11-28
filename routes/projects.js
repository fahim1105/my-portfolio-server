import express from 'express';
import mongoose from 'mongoose';
import Project from '../models/Project.js';
import verifyToken from '../middleware/verifyToken.js';

const router = express.Router();

const toSlug = (text = '') =>
    text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');

const generateUniqueSlug = async (baseText, excludeId = null) => {
    const base = toSlug(baseText) || 'project';
    let candidate = base;
    let counter = 2;
    while (true) {
        const query = excludeId ? { slug: candidate, _id: { $ne: excludeId } } : { slug: candidate };
        const exists = await Project.findOne(query).select('_id');
        if (!exists) return candidate;
        candidate = `${base}-${counter++}`;
    }
};

// GET all projects (public)
router.get('/', async (req, res) => {
    try {
        const projects = await Project.find().sort({ order: 1, createdAt: -1 });
        res.json(projects);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET single project by slug or _id (public)
router.get('/:id', async (req, res) => {
    try {
        const param = req.params.id;
        const orConditions = [{ slug: param.toLowerCase() }];
        if (mongoose.Types.ObjectId.isValid(param)) {
            orConditions.push({ _id: param });
        }
        const project = await Project.findOne({ $or: orConditions });
        if (!project) return res.status(404).json({ message: 'Project not found' });
        res.json(project);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST create project (protected)
router.post('/', verifyToken, async (req, res) => {
    try {
        const slug = await generateUniqueSlug(req.body.slug || req.body.title);
        const project = new Project({ ...req.body, slug });
        const saved = await project.save();
        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// PUT update project (protected)
router.put('/:id', verifyToken, async (req, res) => {
    try {
        const updateData = { ...req.body };
        if (req.body.slug || req.body.title) {
            updateData.slug = await generateUniqueSlug(req.body.slug || req.body.title, req.params.id);
        }
        const updated = await Project.findByIdAndUpdate(req.params.id, updateData, {
            new: true,
            runValidators: true,
        });
        if (!updated) return res.status(404).json({ message: 'Project not found' });
        res.json(updated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// PATCH bulk reorder (protected) — body: [{ _id, order }, ...]
router.patch('/reorder', verifyToken, async (req, res) => {
    try {
        const updates = req.body;
        await Promise.all(
            updates.map(({ _id, order }) =>
                Project.findByIdAndUpdate(_id, { order })
            )
        );
        res.json({ message: 'Reordered successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// DELETE project (protected)
router.delete('/:id', verifyToken, async (req, res) => {
    try {
        const deleted = await Project.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: 'Project not found' });
        res.json({ message: 'Project deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

export default router;
