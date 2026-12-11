import mongoose, { Document, Schema } from 'mongoose';

export interface IDrawing extends Document {
  title: string;
  ownerId: mongoose.Types.ObjectId;
  elements: Record<string, unknown>[];
  appState: Record<string, unknown>;
  thumbnail: string;
  collaborators: mongoose.Types.ObjectId[];
  schemaVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const drawingSchema = new Schema<IDrawing>(
  {
    title: { type: String, required: true, default: 'Untitled Drawing', trim: true, maxlength: 140 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    elements: { type: [Object], default: [] },
    appState: { type: Schema.Types.Mixed, default: {} },
    thumbnail: { type: String, default: '' },
    collaborators: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    schemaVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const Drawing = mongoose.model<IDrawing>('Drawing', drawingSchema);
