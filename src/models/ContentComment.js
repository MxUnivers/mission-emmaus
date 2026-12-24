
import mongoose from 'mongoose';

const contentCommentSchema = new mongoose.Schema(
  {
    resourceType: { type: String, enum: ['video', 'gallery'], required: true, index: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    authorName: { type: String, required: true, trim: true, maxlength: 120 },
    authorEmail: { type: String, lowercase: true, trim: true, default: '' },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    editedAt: { type: Date, default: null },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, select: false },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  },
  { timestamps: true }
);

contentCommentSchema.index({ resourceType: 1, resourceId: 1, status: 1, createdAt: -1 });
contentCommentSchema.index({ author: 1, createdAt: -1 });
export const ContentComment = mongoose.model('ContentComment', contentCommentSchema);
