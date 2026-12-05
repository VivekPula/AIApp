import express from 'express';
import mongoose from 'mongoose';
import auth from '../middleware/auth.js';
import requireRole from '../middleware/requireRole.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Ticket from '../models/Ticket.js';
import ReturnRequest from '../models/ReturnRequest.js';
import Refund from '../models/Refund.js';
import { formatRefund, formatReturnRequest, formatTicket } from '../agent/tools.js';

const router = express.Router();

router.use(auth, requireRole('support', 'admin'));

const VALID_TICKET_STATUSES = [
  'open',
  'in_progress',
  'escalated',
  'awaiting_customer',
  'resolved',
  'closed',
];
const VALID_TICKET_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_RETURN_STATUSES = [
  'requested',
  'label_issued',
  'in_transit',
  'received',
  'inspected',
  'approved',
  'rejected',
];
const VALID_REFUND_STATUSES = [
  'requested',
  'approved',
  'processing',
  'completed',
  'disputed',
  'rejected',
];

const findTicketByIdOrNumber = async (id) => {
  const clean = String(id || '').trim();
  if (!clean) return null;
  if (mongoose.Types.ObjectId.isValid(clean)) {
    return Ticket.findById(clean);
  }
  return Ticket.findOne({ ticketNumber: clean.toUpperCase() });
};

router.get('/queue', async (req, res) => {
  try {
    const [tickets, conversations, returns, refunds] = await Promise.all([
      Ticket.find({})
        .populate('userId', 'name email')
        .populate('assignedTo', 'name email')
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean(),
      Conversation.find({ status: { $in: ['escalated', 'active'] } })
        .populate('userId', 'name email')
        .populate('assignedTo', 'name email')
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean(),
      ReturnRequest.find({})
        .populate('userId', 'name email')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Refund.find({})
        .populate('userId', 'name email')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
    ]);

    return res.json({
      tickets: tickets.map((t) => ({
        ...formatTicket(t),
        customer: t.userId ? { name: t.userId.name, email: t.userId.email } : null,
        assignedToUser: t.assignedTo ? { name: t.assignedTo.name, email: t.assignedTo.email } : null,
      })),
      conversations: conversations.map((c) => ({
        _id: c._id,
        title: c.title,
        status: c.status,
        summary: c.summary,
        lastMessageAt: c.lastMessageAt,
        updatedAt: c.updatedAt,
        customer: c.userId ? { name: c.userId.name, email: c.userId.email } : null,
      })),
      returns: returns.map((r) => ({
        ...formatReturnRequest(r),
        customer: r.userId ? { name: r.userId.name, email: r.userId.email } : null,
      })),
      refunds: refunds.map((ref) => ({
        ...formatRefund(ref),
        customer: ref.userId ? { name: ref.userId.name, email: ref.userId.email } : null,
      })),
    });
  } catch (err) {
    console.error('Support queue error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/conversations/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    const conversation = await Conversation.findById(req.params.id)
      .populate('userId', 'name email')
      .lean();
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .lean();

    return res.json({ conversation, messages });
  } catch (err) {
    console.error('Support get conversation error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/conversations/:id/reply', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const resolve = Boolean(req.body?.resolve);

    if (!content) {
      return res.status(400).json({ error: 'Reply content is required' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const message = await Message.create({
      conversationId: conversation._id,
      role: 'assistant',
      content: `[Human Support] ${content}`,
    });

    conversation.assignedTo = req.user.userId;
    conversation.lastMessageAt = new Date();
    if (resolve) {
      conversation.status = 'resolved';
    }
    await conversation.save();

    return res.status(201).json({ message, conversation });
  } catch (err) {
    console.error('Support reply error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/tickets/:id', async (req, res) => {
  try {
    const ticket = await findTicketByIdOrNumber(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const { status, priority, assignToMe } = req.body || {};

    if (status !== undefined) {
      if (!VALID_TICKET_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid ticket status' });
      }
      ticket.status = status;
    }

    if (priority !== undefined) {
      if (!VALID_TICKET_PRIORITIES.includes(priority)) {
        return res.status(400).json({ error: 'Invalid ticket priority' });
      }
      ticket.priority = priority;
    }

    if (assignToMe) {
      ticket.assignedTo = req.user.userId;
      if (ticket.status === 'open' || ticket.status === 'escalated') {
        ticket.status = 'in_progress';
      }
    }

    await ticket.save();
    return res.json({ ticket: formatTicket(ticket) });
  } catch (err) {
    console.error('Update ticket error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/tickets/:id/notes', async (req, res) => {
  try {
    const ticket = await findTicketByIdOrNumber(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content) {
      return res.status(400).json({ error: 'Note content is required' });
    }

    ticket.notes.push({
      authorId: req.user.userId,
      authorRole: req.user.role === 'admin' ? 'admin' : 'support',
      content,
      createdAt: new Date(),
    });

    if (req.body?.status && VALID_TICKET_STATUSES.includes(req.body.status)) {
      ticket.status = req.body.status;
    } else if (ticket.status === 'open' || ticket.status === 'escalated') {
      ticket.status = 'awaiting_customer';
    }

    if (!ticket.assignedTo) {
      ticket.assignedTo = req.user.userId;
    }

    await ticket.save();
    return res.status(201).json({ ticket: formatTicket(ticket) });
  } catch (err) {
    console.error('Support add ticket note error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/returns/:returnNumber', async (req, res) => {
  try {
    const clean = String(req.params.returnNumber || '').trim().toUpperCase();
    const status = req.body?.status;
    if (!VALID_RETURN_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid return status' });
    }

    const ret = await ReturnRequest.findOneAndUpdate(
      { returnNumber: clean },
      { $set: { status } },
      { returnDocument: 'after' }
    );
    if (!ret) {
      return res.status(404).json({ error: 'Return request not found' });
    }
    return res.json({ returnRequest: formatReturnRequest(ret) });
  } catch (err) {
    console.error('Update return status error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/refunds/:refundNumber', async (req, res) => {
  try {
    const clean = String(req.params.refundNumber || '').trim().toUpperCase();
    const status = req.body?.status;
    if (!VALID_REFUND_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid refund status' });
    }

    const update = { status };
    if (status === 'completed') {
      update.processedAt = new Date();
    }

    const refund = await Refund.findOneAndUpdate(
      { refundNumber: clean },
      { $set: update },
      { returnDocument: 'after' }
    );
    if (!refund) {
      return res.status(404).json({ error: 'Refund not found' });
    }
    return res.json({ refund: formatRefund(refund) });
  } catch (err) {
    console.error('Update refund status error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
