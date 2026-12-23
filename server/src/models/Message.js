import mongoose from 'mongoose';

const sourceSchema = new mongoose.Schema(
  {
    documentId: { type: String, required: true },
    docName: { type: String, required: true },
    page: { type: Number, default: 1 },
    chunkIndex: { type: Number, default: 0 },
    snippet: { type: String, required: true },
    score: { type: Number, required: true },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChatSession',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    sources: {
      type: [sourceSchema],
      default: [],
    },
    feedback: {
      type: String,
      enum: ['up', 'down', null],
      default: null,
    },
  },
  { timestamps: true }
);

messageSchema.index({ sessionId: 1, createdAt: 1 });

messageSchema.methods.toClientJSON = function () {
  return {
    id: this._id.toString(),
    sessionId: this.sessionId.toString(),
    role: this.role,
    content: this.content,
    sources: this.sources,
    feedback: this.feedback,
    createdAt: this.createdAt,
  };
};

export const Message = mongoose.model('Message', messageSchema);

