import mongoose from 'mongoose';

const blogSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        slug: { type: String, unique: true, sparse: true, trim: true, lowercase: true },
        excerpt: { type: String, default: '' },
        content: { type: String, required: true },
        coverImage: { type: String, default: '' },
        category: { type: String, default: 'Development', trim: true },
        tags: [String],
        readTime: { type: String, default: '3 min read' },
        published: { type: Boolean, default: true },
        publishedAt: { type: Date, default: Date.now },
        views: { type: Number, default: 0 },
        order: { type: Number, default: 0 },
    },
    { timestamps: true }
);

export default mongoose.model('Blog', blogSchema);
