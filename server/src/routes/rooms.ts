import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { CollaborationRoom } from '../models/CollaborationRoom.js';
import { Drawing } from '../models/Drawing.js';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  try {
    const drawingId = typeof req.body?.drawingId === 'string' ? req.body.drawingId : null;
    const roomId = crypto.randomBytes(5).toString('hex');

    let initialElements: Record<string, unknown>[] = [];
    if (drawingId) {
      const drawing = await Drawing.findById(drawingId).catch(() => null);
      if (drawing) {
        initialElements = drawing.elements;
      }
    }

    await CollaborationRoom.create({
      roomId,
      drawingId: drawingId || null,
      elements: initialElements,
      participants: [],
    });

    res.status(201).json({ roomId, drawingId });
  } catch (err) {
    console.error('[rooms/create]', err);
    res.status(500).json({ message: 'Failed to create collaboration room' });
  }
});

router.get('/:roomId', async (req: Request, res: Response) => {
  try {
    const room = await CollaborationRoom.findOne({ roomId: req.params.roomId });
    if (!room) {
      res.status(404).json({ message: 'Room not found' });
      return;
    }
    res.json({
      roomId: room.roomId,
      drawingId: room.drawingId,
      elements: room.elements,
    });
  } catch {
    res.status(500).json({ message: 'Failed to load room' });
  }
});

export default router;
