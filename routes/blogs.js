import express from 'express';
import mongoose from 'mongoose';
import Blog from '../models/Blog.js';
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
    const base = toSlug(baseText) || 'blog-post';
    let candidate = base;
    let counter = 2;
    while (true) {
        const query = excludeId ? { slug: candidate, _id: { $ne: excludeId } } : { slug: candidate };
        const exists = await Blog.findOne(query).select('_id');
        if (!exists) return candidate;
        candidate = `${base}-${counter++}`;
    }
};

const calculateReadTime = (content = '') => {
    const words = content.trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.ceil(words / 200));
    return `${mins} min read`;
};

// GET all published blogs (public)
router.get('/', async (req, res) => {
    try {
        const blogs = await Blog.find({ published: true }).sort({ order: 1, createdAt: -1 });
        res.json(blogs);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET all blogs including drafts (protected - admin)
router.get('/admin/all', verifyToken, async (req, res) => {
    try {
        const blogs = await Blog.find().sort({ order: 1, createdAt: -1 });
        res.json(blogs);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET single published blog by slug or _id (public)
router.get('/:id', async (req, res) => {
    try {
        const param = req.params.id;
        const orConditions = [{ slug: param.toLowerCase() }];
        if (mongoose.Types.ObjectId.isValid(param)) {
            orConditions.push({ _id: param });
        }
        const blog = await Blog.findOneAndUpdate(
            { $or: orConditions, published: true },
            { $inc: { views: 1 } },
            { new: true }
        );
        if (!blog) return res.status(404).json({ message: 'Blog post not found' });
        res.json(blog);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// PATCH bulk reorder (protected) — body: [{ _id, order }, ...]
router.patch('/reorder', verifyToken, async (req, res) => {
    try {
        const updates = req.body;
        await Promise.all(
            updates.map(({ _id, order }) =>
                Blog.findByIdAndUpdate(_id, { order })
            )
        );
        res.json({ message: 'Reordered successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST create blog (protected)
router.post('/', verifyToken, async (req, res) => {
    try {
        const slug = await generateUniqueSlug(req.body.slug || req.body.title);
        const readTime = req.body.readTime?.trim() || calculateReadTime(req.body.content);
        const payload = { ...req.body, slug, readTime };
        if (req.body.publishedAt) {
            payload.publishedAt = new Date(req.body.publishedAt);
        }
        const blog = new Blog(payload);
        const saved = await blog.save();
        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// PUT update blog (protected)
router.put('/:id', verifyToken, async (req, res) => {
    try {
        const updateData = { ...req.body };
        if (req.body.slug || req.body.title) {
            updateData.slug = await generateUniqueSlug(req.body.slug || req.body.title, req.params.id);
        }
        if (req.body.content && !req.body.readTime?.trim()) {
            updateData.readTime = calculateReadTime(req.body.content);
        }
        if (req.body.publishedAt) {
            updateData.publishedAt = new Date(req.body.publishedAt);
        } else {
            delete updateData.publishedAt;
        }
        const updated = await Blog.findByIdAndUpdate(req.params.id, updateData, {
            new: true,
            runValidators: true,
        });
        if (!updated) return res.status(404).json({ message: 'Blog post not found' });
        res.json(updated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// DELETE blog (protected)
router.delete('/:id', verifyToken, async (req, res) => {
    try {
        const deleted = await Blog.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: 'Blog post not found' });
        res.json({ message: 'Blog post deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

export default router;
