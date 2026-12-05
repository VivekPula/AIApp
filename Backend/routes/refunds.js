import express from 'express';
import auth from '../middleware/auth.js';
import {
  escalateDisputedRefund,
  getRefundStatus,
  initiateRefund,
} from '../agent/tools.js';

const router = express.Router();

router.use(auth);

router.get('/', async (req, res) => {
  try {
    const orderNumber = typeof req.query?.orderNumber === 'string' ? req.query.orderNumber : '';
    const refunds = await getRefundStatus(req.user.userId, orderNumber);
    return res.json({ refunds });
  } catch (err) {
    console.error('List refunds error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:identifier', async (req, res) => {
  try {
    const refunds = await getRefundStatus(req.user.userId, req.params.identifier);
    if (refunds.length === 0) {
      return res.status(404).json({ error: 'No refunds found for that identifier' });
    }
    return res.json({ refunds });
  } catch (err) {
    console.error('Get refund error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { orderNumber, reason } = req.body || {};
    const result = await initiateRefund(req.user.userId, orderNumber, reason);

    if (!result.ok) {
      const statusMap = {
        INVALID_INPUT: 400,
        NOT_FOUND: 404,
        NO_PAID_PAYMENT: 409,
        REFUND_EXISTS: 409,
        NOT_ELIGIBLE: 409,
      };
      return res.status(statusMap[result.code] || 400).json({
        error: result.message,
        refund: result.refund || null,
      });
    }

    return res.status(201).json({ refund: result.refund });
  } catch (err) {
    console.error('Initiate refund error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:refundNumber/dispute', async (req, res) => {
  try {
    const { disputeReason, conversationId } = req.body || {};
    const result = await escalateDisputedRefund(
      req.user.userId,
      req.params.refundNumber,
      disputeReason,
      conversationId
    );

    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 400;
      return res.status(status).json({ error: result.message });
    }

    return res.status(201).json({
      refund: result.refund,
      ticket: result.ticket,
    });
  } catch (err) {
    console.error('Dispute refund error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
