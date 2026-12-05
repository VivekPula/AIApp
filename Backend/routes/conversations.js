import express from 'express';
import mongoose from 'mongoose';
import auth from '../middleware/auth.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { runAgent } from '../agent/graph.js';

const router = express.Router();

router.use(auth);

const findOwnedConversation = async (id, userId, res) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(404).json({ error: 'Conversation not found' });
    return null;
  }

  const conversation = await Conversation.findById(id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' });
    return null;
  }

  if (conversation.userId.toString() !== userId) {
    res.status(403).json({ error: 'Forbidden' });
    return null;
  }

  return conversation;
};

router.get('/', async (req, res) => {
  try {
    const conversations = await Conversation.find({ userId: req.user.userId })
      .sort({ updatedAt: -1 })
      .limit(10);
    return res.json({ conversations });
  } catch (err) {
    console.error('List conversations error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' && req.body.title.trim()
      ? req.body.title.trim()
      : 'Support Chat';

    const conversation = await Conversation.create({
      userId: req.user.userId,
      title,
    });

    return res.status(201).json(conversation);
  } catch (err) {
    console.error('Create conversation error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const conversation = await findOwnedConversation(req.params.id, req.user.userId, res);
    if (!conversation) return;

    const messages = await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1 });
    return res.json({ conversation, messages });
  } catch (err) {
    console.error('Get conversation error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/messages', async (req, res) => {
  try {
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content) {
      return res.status(400).json({ error: 'Message content is required' });
    }

    const conversation = await findOwnedConversation(req.params.id, req.user.userId, res);
    if (!conversation) return;

    const recentMessages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    const history = recentMessages.reverse().map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMessage = await Message.create({
      conversationId: conversation._id,
      role: 'user',
      content,
    });

    const agentResult = await runAgent({
      userId: req.user.userId,
      conversationId: conversation._id.toString(),
      userMessage: content,
      history,
    });

    const assistantMessage = await Message.create({
      conversationId: conversation._id,
      role: 'assistant',
      content: agentResult.reply,
    });

    if (agentResult.status) {
      conversation.status = agentResult.status;
    }
    const escalatedSummary =
      agentResult.escalationReason || agentResult.actionResult?.ticket?.subject;
    if (agentResult.status === 'escalated' && escalatedSummary) {
      conversation.summary = escalatedSummary;
    }
    conversation.lastMessageAt = new Date();
    await conversation.save();

    return res.status(201).json({
      reply: agentResult.reply,
      userMessage,
      assistantMessage,
      conversation,
    });
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

