import express from 'express';
import auth from '../middleware/auth.js';
import {
  addTicketNote,
  createTicket,
  getMyTickets,
  getTicketDetails,
} from '../agent/tools.js';

const router = express.Router();

router.use(auth);

router.get('/', async (req, res) => {
  try {
    const tickets = await getMyTickets(req.user.userId);
    return res.json({ tickets });
  } catch (err) {
    console.error('List tickets error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { category, subject, description, orderNumber, priority, conversationId } = req.body || {};
    const result = await createTicket(req.user.userId, {
      category,
      subject,
      description,
      orderNumber,
      priority,
      conversationId,
    });

    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 400;
      return res.status(status).json({ error: result.message });
    }

    return res.status(201).json({ ticket: result.ticket });
  } catch (err) {
    console.error('Create ticket error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const ticket = await getTicketDetails(req.user.userId, req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    return res.json({ ticket });
  } catch (err) {
    console.error('Get ticket error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/notes', async (req, res) => {
  try {
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const result = await addTicketNote(req.user.userId, req.params.id, content);

    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 400;
      return res.status(status).json({ error: result.message });
    }

    return res.status(201).json({ ticket: result.ticket });
  } catch (err) {
    console.error('Add ticket note error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
