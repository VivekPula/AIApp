import express from 'express';
import auth from '../middleware/auth.js';
import {
  getPaymentStatus,
  investigateFailedPayment,
  reportDuplicatePayment,
} from '../agent/tools.js';

const router = express.Router();

router.use(auth);

router.get('/:orderNumber', async (req, res) => {
  try {
    const paymentSummary = await getPaymentStatus(req.user.userId, req.params.orderNumber);
    if (!paymentSummary) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.json({ paymentSummary });
  } catch (err) {
    console.error('Get payment status error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:orderNumber/investigate', async (req, res) => {
  try {
    const investigation = await investigateFailedPayment(
      req.user.userId,
      req.params.orderNumber
    );
    if (!investigation) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.json({ investigation });
  } catch (err) {
    console.error('Investigate failed payment error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:orderNumber/report-duplicate', async (req, res) => {
  try {
    const { details, conversationId } = req.body || {};
    const result = await reportDuplicatePayment(req.user.userId, req.params.orderNumber, {
      details,
      conversationId,
    });

    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 400;
      return res.status(status).json({ error: result.message });
    }

    return res.status(201).json({
      duplicateDetected: result.duplicateDetected,
      flaggedPaymentRefs: result.flaggedPaymentRefs,
      ticket: result.ticket,
    });
  } catch (err) {
    console.error('Report duplicate payment error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
