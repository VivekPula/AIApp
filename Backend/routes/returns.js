import express from 'express';
import auth from '../middleware/auth.js';
import {
  checkReturnEligibility,
  getMyReturns,
  submitReturnRequest,
} from '../agent/tools.js';

const router = express.Router();

router.use(auth);

router.get('/', async (req, res) => {
  try {
    const orderNumber = typeof req.query?.orderNumber === 'string' ? req.query.orderNumber : '';
    const returns = await getMyReturns(req.user.userId, orderNumber);
    return res.json({ returns });
  } catch (err) {
    console.error('List returns error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:orderNumber/eligibility', async (req, res) => {
  try {
    const eligibility = await checkReturnEligibility(req.user.userId, req.params.orderNumber);
    if (!eligibility.ok) {
      const status = eligibility.code === 'NOT_FOUND' ? 404 : 400;
      return res.status(status).json({ error: eligibility.message });
    }
    return res.json({ eligibility });
  } catch (err) {
    console.error('Check return eligibility error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { orderNumber, items, reason, issueType } = req.body || {};
    const result = await submitReturnRequest(req.user.userId, orderNumber, {
      items,
      reason,
      issueType,
    });

    if (!result.ok) {
      const statusMap = {
        INVALID_INPUT: 400,
        ITEM_NOT_RETURNABLE: 400,
        NOT_FOUND: 404,
        NOT_ELIGIBLE: 409,
      };
      return res.status(statusMap[result.code] || 400).json({
        error: result.message,
        existingReturn: result.existingReturn || null,
      });
    }

    return res.status(201).json({ returnRequest: result.returnRequest });
  } catch (err) {
    console.error('Submit return error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
