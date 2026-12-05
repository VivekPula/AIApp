import express from 'express';
import auth from '../middleware/auth.js';
import {
  cancelOrder,
  getMyOrders,
  getOrderDetails,
  getOrderTracking,
  reportOrderIssue,
} from '../agent/tools.js';

const router = express.Router();

router.use(auth);

router.get('/', async (req, res) => {
  try {
    const orders = await getMyOrders(req.user.userId);
    return res.json({ orders });
  } catch (err) {
    console.error('List orders error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:orderNumber', async (req, res) => {
  try {
    const order = await getOrderDetails(req.user.userId, req.params.orderNumber);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.json({ order });
  } catch (err) {
    console.error('Get order error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:orderNumber/tracking', async (req, res) => {
  try {
    const tracking = await getOrderTracking(req.user.userId, req.params.orderNumber);
    if (!tracking) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.json({ tracking });
  } catch (err) {
    console.error('Get tracking error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:orderNumber/cancel', async (req, res) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    const result = await cancelOrder(req.user.userId, req.params.orderNumber, reason);

    if (!result.ok) {
      const statusMap = {
        INVALID_INPUT: 400,
        NOT_FOUND: 404,
        ALREADY_CANCELLED: 409,
        NOT_CANCELLABLE: 409,
      };
      return res.status(statusMap[result.code] || 400).json({
        error: result.message,
        order: result.order || null,
      });
    }

    return res.json({ order: result.order });
  } catch (err) {
    console.error('Cancel order error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:orderNumber/report-issue', async (req, res) => {
  try {
    const { issueType, items, description, conversationId } = req.body || {};
    const result = await reportOrderIssue(req.user.userId, req.params.orderNumber, {
      issueType,
      items,
      description,
      conversationId,
    });

    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 400;
      return res.status(status).json({ error: result.message });
    }

    return res.status(201).json({ ticket: result.ticket });
  } catch (err) {
    console.error('Report order issue error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
