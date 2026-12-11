import { Router, Response } from 'express';
import { z } from 'zod';
import { Drawing } from '../models/Drawing.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';

const router = Router();

const upsertSchema = z.object({
  title: z.string().min(1).max(140).optional(),
  elements: z.array(z.record(z.unknown())).optional(),
  appState: z.record(z.unknown()).optional(),
  thumbnail: z.string().optional(),
});

router.use(requireAuth);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter: Record<string, unknown> = {
      $or: [{ ownerId: req.user!.userId }, { collaborators: req.user!.userId }],
    };
    if (q) {
      filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }
    const drawings = await Drawing.find(filter)
      .sort({ updatedAt: -1 })
      .select('-elements');
    res.json({ drawings });
  } catch (err) {
    console.error('[drawings/list]', err);
    res.status(500).json({ message: 'Failed to list drawings' });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = upsertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid drawing payload' });
      return;
    }
    const drawing = await Drawing.create({
      title: parsed.data.title || 'Untitled Drawing',
      ownerId: req.user!.userId,
      elements: parsed.data.elements || [],
      appState: parsed.data.appState || {},
      thumbnail: parsed.data.thumbnail || '',
    });
    res.status(201).json({ drawing });
  } catch (err) {
    console.error('[drawings/create]', err);
    res.status(500).json({ message: 'Failed to create drawing' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const drawing = await Drawing.findById(req.params.id);
    if (!drawing) {
      res.status(404).json({ message: 'Drawing not found' });
      return;
    }
    const isAllowed =
      String(drawing.ownerId) === req.user!.userId ||
      drawing.collaborators.some((c) => String(c) === req.user!.userId);
    if (!isAllowed) {
      res.status(403).json({ message: 'Access denied' });
      return;
    }
    res.json({ drawing });
  } catch {
    res.status(404).json({ message: 'Drawing not found' });
  }
});

router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = upsertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid drawing payload' });
      return;
    }
    const drawing = await Drawing.findById(req.params.id);
    if (!drawing) {
      res.status(404).json({ message: 'Drawing not found' });
      return;
    }
    const isAllowed =
      String(drawing.ownerId) === req.user!.userId ||
      drawing.collaborators.some((c) => String(c) === req.user!.userId);
    if (!isAllowed) {
      res.status(403).json({ message: 'Access denied' });
      return;
    }

    if (parsed.data.title !== undefined) drawing.title = parsed.data.title;
    if (parsed.data.elements !== undefined) drawing.elements = parsed.data.elements;
    if (parsed.data.appState !== undefined) drawing.appState = parsed.data.appState;
    if (parsed.data.thumbnail !== undefined) drawing.thumbnail = parsed.data.thumbnail;
    await drawing.save();

    res.json({ drawing });
  } catch (err) {
    console.error('[drawings/update]', err);
    res.status(500).json({ message: 'Failed to update drawing' });
  }
});

router.post('/:id/duplicate', async (req: AuthRequest, res: Response) => {
  try {
    const orig = await Drawing.findById(req.params.id);
    if (!orig) {
      res.status(404).json({ message: 'Drawing not found' });
      return;
    }
    if (String(orig.ownerId) !== req.user!.userId) {
      res.status(403).json({ message: 'Access denied' });
      return;
    }
    const copy = await Drawing.create({
      title: `${orig.title} (Copy)`,
      ownerId: req.user!.userId,
      elements: orig.elements,
      appState: orig.appState,
      thumbnail: orig.thumbnail,
    });
    res.status(201).json({ drawing: copy });
  } catch {
    res.status(500).json({ message: 'Failed to duplicate drawing' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const drawing = await Drawing.findById(req.params.id);
    if (!drawing) {
      res.status(404).json({ message: 'Drawing not found' });
      return;
    }
    if (String(drawing.ownerId) !== req.user!.userId) {
      res.status(403).json({ message: 'Access denied' });
      return;
    }
    await drawing.deleteOne();
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: 'Failed to delete drawing' });
  }
});

export default router;
