import express from 'express';
import auth from '../middleware/auth.js';
import requireRole from '../middleware/requireRole.js';
import Conversation from '../models/Conversation.js';

const router = express.Router();

router.get('/stats', auth, requireRole('admin'), async (req, res) => {
  try {
    const [resolvedByAi, escalatedToHuman] = await Promise.all([
      Conversation.countDocuments({ status: 'resolved' }),
      Conversation.countDocuments({ status: 'escalated' }),
    ]);

    return res.json({ resolvedByAi, escalatedToHuman });
  } catch (err) {
    console.error('Admin stats error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
