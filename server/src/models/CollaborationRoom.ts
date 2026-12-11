import mongoose, { Document, Schema } from 'mongoose';

export interface ICollaborationRoom extends Document {
  roomId: string;
  drawingId: mongoose.Types.ObjectId | null;
  elements: Record<string, unknown>[];
  participants: Array<{
    socketId: string;
    userId?: string;
    name: string;
    color: string;
  }>;
  createdAt: Date;
}

const collaborationRoomSchema = new Schema<ICollaborationRoom>(
  {
    roomId: { type: String, required: true, unique: true, index: true },
    drawingId: { type: Schema.Types.ObjectId, ref: 'Drawing', default: null },
    elements: { type: [Object], default: [] },
    participants: {
      type: [
        {
          socketId: String,
          userId: String,
          name: String,
          color: String,
        },
      ],
      default: [],
    },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export const CollaborationRoom = mongoose.model<ICollaborationRoom>(
  'CollaborationRoom',
  collaborationRoomSchema
);
