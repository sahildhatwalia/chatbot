import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['chunking', 'embedding', 'ready', 'failed'],
      default: 'chunking',
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
    pageCount: {
      type: Number,
      default: 1,
    },
    pineconeNamespace: {
      type: String,
      required: true,
    },
    previewChunks: {
      type: [
        new mongoose.Schema(
          {
            chunkIndex: Number,
            page: Number,
            text: String,
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

documentSchema.index({ userId: 1, createdAt: -1 });

documentSchema.methods.toClientJSON = function () {
  return {
    id: this._id.toString(),
    filename: this.filename,
    mimeType: this.mimeType,
    sizeBytes: this.sizeBytes,
    status: this.status,
    chunkCount: this.chunkCount,
    pageCount: this.pageCount,
    previewChunks: this.previewChunks,
    errorMessage: this.errorMessage,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const KnowledgeDocument = mongoose.model('KnowledgeDocument', documentSchema);

