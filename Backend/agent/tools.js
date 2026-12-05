import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import ReturnRequest from '../models/ReturnRequest.js';
import Refund from '../models/Refund.js';
import Ticket from '../models/Ticket.js';
import Conversation from '../models/Conversation.js';

const ISSUE_LABELS = {
  missing_item: 'Missing item',
  incorrect_item: 'Incorrect item received',
  damaged_item: 'Damaged item',
};

const FAILURE_REMEDIATIONS = {
  avs_zip_mismatch:
    'The billing postal code did not match your card issuer records. Confirm your billing ZIP code and retry; any temporary hold drops off within 1–3 business days.',
  expired_card:
    'The card appears to be expired. Update your expiration date or use another supported payment method (Visa, Mastercard, Amex, Discover, Apple Pay, or Google Pay).',
  insufficient_funds:
    'The charge was declined due to insufficient funds. Please verify your available balance or try a different payment method.',
  do_not_honor:
    'Your bank declined the transaction without a specific reason. Contact your card issuer to authorize the charge before retrying.',
};

const generateCode = async (prefix, Model) => {
  const count = await Model.countDocuments();
  const suffix = Math.floor(10 + Math.random() * 90);
  return `${prefix}-${1001 + count}${suffix}`;
};

export const formatOrder = (order) => ({
  orderNumber: order.orderNumber,
  status: order.status,
  items: (order.items || []).map((item) => ({
    productName: item.productName,
    quantity: item.quantity,
    price: item.price,
    isReturnable: item.isReturnable !== false,
  })),
  total: order.totalAmount,
  shippingAddress: order.shippingAddress || null,
  carrier: order.carrier || null,
  trackingNumber: order.trackingNumber || null,
  estimatedDelivery: order.estimatedDelivery || null,
  deliveredAt: order.deliveredAt || null,
  cancelledAt: order.cancelledAt || null,
  cancellationReason: order.cancellationReason || null,
  trackingEvents: (order.trackingEvents || []).map((ev) => ({
    status: ev.status,
    location: ev.location,
    description: ev.description,
    timestamp: ev.timestamp,
  })),
  orderedAt: order.orderedAt,
});

export const formatPayment = (payment) => ({
  paymentRef: payment.paymentRef,
  orderNumber: payment.orderNumber,
  amount: payment.amount,
  currency: payment.currency || 'USD',
  method: payment.method,
  last4: payment.last4,
  status: payment.status,
  failureCode: payment.failureCode || null,
  failureReason: payment.failureReason || null,
  isDuplicateFlagged: Boolean(payment.isDuplicateFlagged),
  paidAt: payment.paidAt || null,
  createdAt: payment.createdAt,
});

export const formatRefund = (refund) => ({
  refundNumber: refund.refundNumber,
  orderNumber: refund.orderNumber,
  amount: refund.amount,
  reason: refund.reason,
  status: refund.status,
  disputeReason: refund.disputeReason || null,
  estimatedArrival: refund.estimatedArrival || null,
  processedAt: refund.processedAt || null,
  createdAt: refund.createdAt,
});

export const formatReturnRequest = (ret) => ({
  returnNumber: ret.returnNumber,
  orderNumber: ret.orderNumber,
  items: (ret.items || []).map((item) => ({
    productName: item.productName,
    quantity: item.quantity,
    reason: item.reason || '',
  })),
  issueType: ret.issueType,
  reason: ret.reason,
  status: ret.status,
  returnShippingFee: Number(ret.returnShippingFee || 0),
  prepaidLabelCode: ret.prepaidLabelCode || null,
  createdAt: ret.createdAt,
});

export const formatTicket = (ticket) => ({
  id: ticket._id?.toString(),
  ticketNumber: ticket.ticketNumber,
  conversationId: ticket.conversationId?.toString() || null,
  orderNumber: ticket.orderNumber || null,
  category: ticket.category,
  priority: ticket.priority,
  status: ticket.status,
  subject: ticket.subject,
  description: ticket.description,
  assignedTo: ticket.assignedTo || null,
  notes: (ticket.notes || []).map((n) => ({
    authorRole: n.authorRole,
    content: n.content,
    createdAt: n.createdAt,
  })),
  createdAt: ticket.createdAt,
  updatedAt: ticket.updatedAt,
});

export const getMyOrders = async (userId) => {
  if (!userId) return [];
  const orders = await Order.find({ userId }).sort({ orderedAt: -1 }).lean();
  return orders.map(formatOrder);
};

export const getOrderDetails = async (userId, orderNumber) => {
  if (!userId || !orderNumber) return null;
  const normalized = String(orderNumber).trim().toUpperCase();
  const order = await Order.findOne({ userId, orderNumber: normalized }).lean();
  return order ? formatOrder(order) : null;
};

export const getOrderTracking = async (userId, orderNumber) => {
  const order = await getOrderDetails(userId, orderNumber);
  if (!order) return null;
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    carrier: order.carrier,
    trackingNumber: order.trackingNumber,
    estimatedDelivery: order.estimatedDelivery,
    deliveredAt: order.deliveredAt,
    trackingEvents: order.trackingEvents,
  };
};

export const cancelOrder = async (userId, orderNumber, reason = '') => {
  if (!userId || !orderNumber) {
    return { ok: false, code: 'INVALID_INPUT', message: 'User ID and order number are required.' };
  }

  const normalized = String(orderNumber).trim().toUpperCase();
  const order = await Order.findOne({ userId, orderNumber: normalized });
  if (!order) {
    return { ok: false, code: 'NOT_FOUND', message: `Order ${normalized} was not found.` };
  }

  if (order.status === 'cancelled') {
    return {
      ok: false,
      code: 'ALREADY_CANCELLED',
      message: `Order ${normalized} is already cancelled.`,
      order: formatOrder(order),
    };
  }

  if (!['placed', 'confirmed'].includes(order.status)) {
    return {
      ok: false,
      code: 'NOT_CANCELLABLE',
      message: `Order ${normalized} has status "${order.status}" and can no longer be cancelled. Please submit a return once delivered.`,
      order: formatOrder(order),
    };
  }

  const cleanReason = typeof reason === 'string' && reason.trim()
    ? reason.trim()
    : 'Cancelled by customer';

  order.status = 'cancelled';
  order.cancelledAt = new Date();
  order.cancellationReason = cleanReason;
  await order.save();

  return {
    ok: true,
    order: formatOrder(order),
  };
};

export const reportOrderIssue = async (
  userId,
  orderNumber,
  { issueType = 'missing_item', items = [], description = '', conversationId = null } = {}
) => {
  if (!userId || !orderNumber) {
    return { ok: false, code: 'INVALID_INPUT', message: 'User ID and order number are required.' };
  }

  const cleanDesc = typeof description === 'string' ? description.trim() : '';
  if (!cleanDesc) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Please describe the missing or incorrect item issue.' };
  }

  if (!ISSUE_LABELS[issueType]) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Invalid issue type.' };
  }

  const normalized = String(orderNumber).trim().toUpperCase();
  const order = await Order.findOne({ userId, orderNumber: normalized }).lean();
  if (!order) {
    return { ok: false, code: 'NOT_FOUND', message: `Order ${normalized} was not found.` };
  }

  const itemList = Array.isArray(items)
    ? items.map((x) => String(x).trim()).filter(Boolean)
    : [];

  const subject = `${ISSUE_LABELS[issueType]} on ${normalized}`;
  const fullDescription = itemList.length > 0
    ? `Affected items: ${itemList.join(', ')}\n\n${cleanDesc}`
    : cleanDesc;

  const validConvId =
    conversationId && mongoose.Types.ObjectId.isValid(conversationId) ? conversationId : null;

  const ticketNumber = await generateCode('TKT', Ticket);
  const ticket = await Ticket.create({
    ticketNumber,
    userId,
    conversationId: validConvId,
    orderNumber: normalized,
    category: 'missing_or_wrong_item',
    priority: 'high',
    status: 'escalated',
    subject,
    description: fullDescription,
    notes: [
      {
        authorId: userId,
        authorRole: 'customer',
        content: fullDescription,
      },
    ],
  });

  if (validConvId) {
    await Conversation.findOneAndUpdate(
      { _id: validConvId, userId },
      { status: 'escalated', summary: subject }
    );
  }

  return { ok: true, ticket };
};

export const getMyPayments = async (userId) => {
  if (!userId) return [];
  const payments = await Payment.find({ userId }).sort({ createdAt: -1 }).lean();
  return payments.map(formatPayment);
};

export const getPaymentStatus = async (userId, orderNumber) => {
  if (!userId || !orderNumber) return null;
  const normalized = String(orderNumber).trim().toUpperCase();
  const order = await Order.findOne({ userId, orderNumber: normalized }).lean();
  if (!order) return null;

  const payments = await Payment.find({ userId, orderNumber: normalized })
    .sort({ createdAt: -1 })
    .lean();

  const formatted = payments.map(formatPayment);
  const paidCount = formatted.filter((p) => p.status === 'paid').length;

  return {
    orderNumber: normalized,
    orderTotal: order.totalAmount,
    hasMultiplePaidCharges: paidCount > 1,
    payments: formatted,
  };
};

export const investigateFailedPayment = async (userId, orderNumber) => {
  const summary = await getPaymentStatus(userId, orderNumber);
  if (!summary) return null;

  const failedPayments = summary.payments.filter((p) => p.status === 'failed');
  if (failedPayments.length === 0) {
    return {
      orderNumber: summary.orderNumber,
      hasFailedPayments: false,
      message: `No failed payment attempts were found for ${summary.orderNumber}.`,
      findings: [],
    };
  }

  const findings = failedPayments.map((p) => ({
    paymentRef: p.paymentRef,
    amount: p.amount,
    failureCode: p.failureCode || 'unknown_error',
    failureReason: p.failureReason || 'The payment processor declined this attempt.',
    recommendedAction:
      FAILURE_REMEDIATIONS[p.failureCode] ||
      'Contact your card issuer or escalate to a human support agent for a manual billing check.',
  }));

  return {
    orderNumber: summary.orderNumber,
    hasFailedPayments: true,
    findings,
  };
};

export const reportDuplicatePayment = async (
  userId,
  orderNumber,
  { details = '', conversationId = null } = {}
) => {
  if (!userId || !orderNumber) {
    return { ok: false, code: 'INVALID_INPUT', message: 'User ID and order number are required.' };
  }

  const normalized = String(orderNumber).trim().toUpperCase();
  const order = await Order.findOne({ userId, orderNumber: normalized }).lean();
  if (!order) {
    return { ok: false, code: 'NOT_FOUND', message: `Order ${normalized} was not found.` };
  }

  const paidPayments = await Payment.find({ userId, orderNumber: normalized, status: 'paid' })
    .sort({ createdAt: 1 })
    .lean();

  const duplicateDetected = paidPayments.length > 1;
  const flaggedRefs = duplicateDetected ? paidPayments.slice(1).map((p) => p.paymentRef) : [];

  if (flaggedRefs.length > 0) {
    await Payment.updateMany(
      { userId, orderNumber: normalized, paymentRef: { $in: flaggedRefs } },
      { $set: { isDuplicateFlagged: true } }
    );
  }

  const cleanDetails = typeof details === 'string' ? details.trim() : '';
  const summaryNote = duplicateDetected
    ? `Detected ${paidPayments.length} paid charges on ${normalized} (${paidPayments.map((p) => p.paymentRef).join(', ')}). Flagged ${flaggedRefs.join(', ')} for billing review.`
    : `Customer reported a possible duplicate charge on ${normalized} (1 paid record found in system).`;

  const fullDescription = cleanDetails ? `${summaryNote}\n\nCustomer note: ${cleanDetails}` : summaryNote;
  const subject = `Duplicate charge report on ${normalized}`;

  const validConvId =
    conversationId && mongoose.Types.ObjectId.isValid(conversationId) ? conversationId : null;

  const ticketNumber = await generateCode('TKT', Ticket);
  const ticket = await Ticket.create({
    ticketNumber,
    userId,
    conversationId: validConvId,
    orderNumber: normalized,
    category: 'billing_duplicate',
    priority: 'high',
    status: 'escalated',
    subject,
    description: fullDescription,
    notes: [
      {
        authorId: userId,
        authorRole: 'customer',
        content: fullDescription,
      },
    ],
  });

  if (validConvId) {
    await Conversation.findOneAndUpdate(
      { _id: validConvId, userId },
      { status: 'escalated', summary: subject }
    );
  }

  return {
    ok: true,
    duplicateDetected,
    flaggedPaymentRefs: flaggedRefs,
    ticket,
  };
};

export const getRefundStatus = async (userId, identifier = '') => {
  if (!userId) return [];
  const clean = String(identifier || '').trim().toUpperCase();

  if (!clean) {
    const all = await Refund.find({ userId }).sort({ createdAt: -1 }).lean();
    return all.map(formatRefund);
  }

  const query = clean.startsWith('REF-')
    ? { userId, refundNumber: clean }
    : { userId, orderNumber: clean };

  const refunds = await Refund.find(query).sort({ createdAt: -1 }).lean();
  return refunds.map(formatRefund);
};

export const initiateRefund = async (userId, orderNumber, reason = '') => {
  if (!userId || !orderNumber) {
    return { ok: false, code: 'INVALID_INPUT', message: 'User ID and order number are required.' };
  }

  const normalized = String(orderNumber).trim().toUpperCase();
  const order = await Order.findOne({ userId, orderNumber: normalized }).lean();
  if (!order) {
    return { ok: false, code: 'NOT_FOUND', message: `Order ${normalized} was not found.` };
  }

  const paidPayment = await Payment.findOne({
    userId,
    orderNumber: normalized,
    status: { $in: ['paid', 'partially_refunded'] },
  }).sort({ createdAt: 1 });

  if (!paidPayment) {
    return {
      ok: false,
      code: 'NO_PAID_PAYMENT',
      message: `No refundable paid charge was found for ${normalized}.`,
    };
  }

  const existingRefund = await Refund.findOne({
    userId,
    orderNumber: normalized,
    status: { $in: ['requested', 'approved', 'processing', 'completed'] },
  }).lean();

  if (existingRefund) {
    return {
      ok: false,
      code: 'REFUND_EXISTS',
      message: `Refund ${existingRefund.refundNumber} (${existingRefund.status}) already exists for ${normalized}.`,
      refund: formatRefund(existingRefund),
    };
  }

  const approvedReturn = await ReturnRequest.findOne({
    userId,
    orderNumber: normalized,
    status: { $in: ['inspected', 'approved'] },
  }).lean();

  let refundAmount = 0;
  let defaultReason = '';

  if (order.status === 'cancelled') {
    refundAmount = paidPayment.amount;
    defaultReason = `Full refund for cancelled order ${normalized}`;
  } else if (approvedReturn) {
    const fee = Number(approvedReturn.returnShippingFee || 0);
    refundAmount = Math.max(0, Number((paidPayment.amount - fee).toFixed(2)));
    defaultReason = `Refund for return ${approvedReturn.returnNumber}${fee > 0 ? ` ($${fee.toFixed(2)} return shipping deducted)` : ''}`;
  } else {
    return {
      ok: false,
      code: 'NOT_ELIGIBLE',
      message: `Order ${normalized} is not eligible for an automatic refund yet. Cancel an unshipped order or complete a return request first, or ask to dispute with human support.`,
    };
  }

  const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : defaultReason;
  const refundNumber = await generateCode('REF', Refund);
  const estimatedArrival = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

  const refund = await Refund.create({
    refundNumber,
    userId,
    orderId: order._id,
    orderNumber: normalized,
    paymentId: paidPayment._id,
    returnRequestId: approvedReturn?._id || null,
    amount: refundAmount,
    reason: cleanReason,
    status: 'processing',
    estimatedArrival,
  });

  paidPayment.status = refundAmount < paidPayment.amount ? 'partially_refunded' : 'refunded';
  await paidPayment.save();

  return {
    ok: true,
    refund: formatRefund(refund),
  };
};

const RETURN_WINDOW_DAYS = 30;
const VALID_RETURN_ISSUE_TYPES = ['standard_return', 'damaged', 'defective', 'wrong_item'];

export const getMyReturns = async (userId, orderNumber = '') => {
  if (!userId) return [];
  const clean = String(orderNumber || '').trim().toUpperCase();
  const query = clean ? { userId, orderNumber: clean } : { userId };
  const returns = await ReturnRequest.find(query).sort({ createdAt: -1 }).lean();
  return returns.map(formatReturnRequest);
};

export const checkReturnEligibility = async (userId, orderNumber) => {
  if (!userId || !orderNumber) {
    return { ok: false, code: 'INVALID_INPUT', message: 'User ID and order number are required.' };
  }

  const normalized = String(orderNumber).trim().toUpperCase();
  const order = await Order.findOne({ userId, orderNumber: normalized }).lean();
  if (!order) {
    return { ok: false, code: 'NOT_FOUND', message: `Order ${normalized} was not found.` };
  }

  const existingReturn = await ReturnRequest.findOne({
    userId,
    orderNumber: normalized,
    status: { $ne: 'rejected' },
  }).lean();

  if (existingReturn) {
    return {
      ok: true,
      orderNumber: normalized,
      eligible: false,
      reason: `A return request (${existingReturn.returnNumber}, status: ${existingReturn.status}) already exists for ${normalized}.`,
      existingReturn: formatReturnRequest(existingReturn),
      eligibleItems: [],
      nonReturnableItems: [],
    };
  }

  if (order.status !== 'delivered') {
    return {
      ok: true,
      orderNumber: normalized,
      eligible: false,
      reason: `Order ${normalized} has status "${order.status}". Only delivered orders are eligible for a return.`,
      eligibleItems: [],
      nonReturnableItems: [],
    };
  }

  const referenceDate = order.deliveredAt || order.orderedAt;
  const daysSinceDelivery = Math.max(
    0,
    Math.floor((Date.now() - new Date(referenceDate).getTime()) / (24 * 60 * 60 * 1000))
  );

  if (daysSinceDelivery > RETURN_WINDOW_DAYS) {
    return {
      ok: true,
      orderNumber: normalized,
      eligible: false,
      daysSinceDelivery,
      daysRemaining: 0,
      reason: `Order ${normalized} was delivered ${daysSinceDelivery} days ago, which is outside our ${RETURN_WINDOW_DAYS}-day return window.`,
      eligibleItems: [],
      nonReturnableItems: [],
    };
  }

  const eligibleItems = [];
  const nonReturnableItems = [];
  for (const item of order.items || []) {
    if (item.isReturnable === false) {
      nonReturnableItems.push({ productName: item.productName, quantity: item.quantity });
    } else {
      eligibleItems.push({ productName: item.productName, quantity: item.quantity, price: item.price });
    }
  }

  if (eligibleItems.length === 0) {
    return {
      ok: true,
      orderNumber: normalized,
      eligible: false,
      daysSinceDelivery,
      daysRemaining: RETURN_WINDOW_DAYS - daysSinceDelivery,
      reason: `All items in ${normalized} are marked non-returnable.`,
      eligibleItems: [],
      nonReturnableItems,
    };
  }

  return {
    ok: true,
    orderNumber: normalized,
    eligible: true,
    daysSinceDelivery,
    daysRemaining: RETURN_WINDOW_DAYS - daysSinceDelivery,
    eligibleItems,
    nonReturnableItems,
    standardReturnShippingFee: 6.0,
  };
};

export const submitReturnRequest = async (
  userId,
  orderNumber,
  { items = [], reason = '', issueType = 'standard_return' } = {}
) => {
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (!cleanReason) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Please provide a reason for your return.' };
  }

  if (!VALID_RETURN_ISSUE_TYPES.includes(issueType)) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Invalid return issue type.' };
  }

  const eligibility = await checkReturnEligibility(userId, orderNumber);
  if (!eligibility.ok) return eligibility;

  if (!eligibility.eligible) {
    return {
      ok: false,
      code: 'NOT_ELIGIBLE',
      message: eligibility.reason,
      existingReturn: eligibility.existingReturn || null,
    };
  }

  const normalized = eligibility.orderNumber;
  const order = await Order.findOne({ userId, orderNumber: normalized }).lean();

  const requestedNames = Array.isArray(items)
    ? items.map((x) => (typeof x === 'string' ? x.trim() : x?.productName?.trim())).filter(Boolean)
    : [];

  let chosenItems;
  if (requestedNames.length === 0) {
    chosenItems = eligibility.eligibleItems.map((i) => ({
      productName: i.productName,
      quantity: i.quantity,
      reason: cleanReason,
    }));
  } else {
    const eligibleMap = new Map(
      eligibility.eligibleItems.map((i) => [i.productName.toLowerCase(), i])
    );
    chosenItems = [];
    for (const name of requestedNames) {
      const match = eligibleMap.get(name.toLowerCase());
      if (!match) {
        return {
          ok: false,
          code: 'ITEM_NOT_RETURNABLE',
          message: `"${name}" is either not in ${normalized} or is non-returnable.`,
        };
      }
      chosenItems.push({
        productName: match.productName,
        quantity: match.quantity,
        reason: cleanReason,
      });
    }
  }

  const returnShippingFee = issueType === 'standard_return' ? 6.0 : 0.0;
  const returnNumber = await generateCode('RET', ReturnRequest);
  const prepaidLabelCode = `LBL-${returnNumber}`;

  const doc = await ReturnRequest.create({
    returnNumber,
    userId,
    orderId: order._id,
    orderNumber: normalized,
    items: chosenItems,
    issueType,
    reason: cleanReason,
    status: 'label_issued',
    returnShippingFee,
    prepaidLabelCode,
  });

  return {
    ok: true,
    returnRequest: formatReturnRequest(doc),
  };
};

export const escalateDisputedRefund = async (
  userId,
  identifier,
  disputeReason = '',
  conversationId = null
) => {
  if (!userId || !identifier) {
    return { ok: false, code: 'INVALID_INPUT', message: 'User ID and refund/order identifier are required.' };
  }

  const cleanReason = typeof disputeReason === 'string' ? disputeReason.trim() : '';
  if (!cleanReason) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Please explain why you are disputing this refund.' };
  }

  const cleanId = String(identifier).trim().toUpperCase();
  const query = cleanId.startsWith('REF-')
    ? { userId, refundNumber: cleanId }
    : { userId, orderNumber: cleanId };

  const refund = await Refund.findOne(query).sort({ createdAt: -1 });
  if (!refund) {
    return { ok: false, code: 'NOT_FOUND', message: `No refund record found for ${cleanId}.` };
  }

  refund.status = 'disputed';
  refund.disputeReason = cleanReason;
  await refund.save();

  const subject = `Disputed refund ${refund.refundNumber} (${refund.orderNumber})`;
  const description = `Refund amount: $${Number(refund.amount).toFixed(2)}\nDispute reason: ${cleanReason}`;

  const validConvId =
    conversationId && mongoose.Types.ObjectId.isValid(conversationId) ? conversationId : null;

  const ticketNumber = await generateCode('TKT', Ticket);
  const ticket = await Ticket.create({
    ticketNumber,
    userId,
    conversationId: validConvId,
    orderNumber: refund.orderNumber,
    category: 'refund_dispute',
    priority: 'high',
    status: 'escalated',
    subject,
    description,
    notes: [
      {
        authorId: userId,
        authorRole: 'customer',
        content: description,
      },
    ],
  });

  if (validConvId) {
    await Conversation.findOneAndUpdate(
      { _id: validConvId, userId },
      { status: 'escalated', summary: subject }
    );
  }

  return {
    ok: true,
    refund: formatRefund(refund),
    ticket,
  };
};

const VALID_TICKET_CATEGORIES = [
  'complaint',
  'missing_or_wrong_item',
  'billing_duplicate',
  'refund_dispute',
  'cancellation',
  'general',
];
const VALID_TICKET_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const buildOwnedTicketQuery = (userId, identifier) => {
  const clean = String(identifier || '').trim();
  if (!clean) return null;
  if (mongoose.Types.ObjectId.isValid(clean)) {
    return { _id: clean, userId };
  }
  return { ticketNumber: clean.toUpperCase(), userId };
};

export const getMyTickets = async (userId) => {
  if (!userId) return [];
  const tickets = await Ticket.find({ userId }).sort({ updatedAt: -1 }).lean();
  return tickets.map(formatTicket);
};

export const getTicketDetails = async (userId, identifier) => {
  const query = buildOwnedTicketQuery(userId, identifier);
  if (!userId || !query) return null;
  const ticket = await Ticket.findOne(query).lean();
  return ticket ? formatTicket(ticket) : null;
};

export const createTicket = async (
  userId,
  {
    category = 'complaint',
    subject = '',
    description = '',
    orderNumber = null,
    priority = 'medium',
    conversationId = null,
  } = {}
) => {
  if (!userId) {
    return { ok: false, code: 'INVALID_INPUT', message: 'User ID is required.' };
  }

  const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
  const cleanDescription = typeof description === 'string' ? description.trim() : '';
  if (!cleanSubject || !cleanDescription) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: 'Subject and description are required.',
    };
  }

  const cleanCategory = VALID_TICKET_CATEGORIES.includes(category) ? category : 'complaint';
  const cleanPriority = VALID_TICKET_PRIORITIES.includes(priority) ? priority : 'medium';

  let cleanOrderNumber = null;
  if (typeof orderNumber === 'string' && orderNumber.trim()) {
    cleanOrderNumber = orderNumber.trim().toUpperCase();
    const order = await Order.findOne({ userId, orderNumber: cleanOrderNumber }).lean();
    if (!order) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: `Order ${cleanOrderNumber} was not found under your account.`,
      };
    }
  }

  const validConvId =
    conversationId && mongoose.Types.ObjectId.isValid(conversationId) ? conversationId : null;

  const ticketNumber = await generateCode('TKT', Ticket);
  const ticket = await Ticket.create({
    ticketNumber,
    userId,
    conversationId: validConvId,
    orderNumber: cleanOrderNumber,
    category: cleanCategory,
    priority: cleanPriority,
    status: 'open',
    subject: cleanSubject,
    description: cleanDescription,
    notes: [
      {
        authorId: userId,
        authorRole: 'customer',
        content: cleanDescription,
      },
    ],
  });

  return {
    ok: true,
    ticket: formatTicket(ticket),
  };
};

export const addTicketNote = async (userId, identifier, content = '') => {
  const query = buildOwnedTicketQuery(userId, identifier);
  if (!userId || !query) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Valid ticket identifier is required.' };
  }

  const cleanContent = typeof content === 'string' ? content.trim() : '';
  if (!cleanContent) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Note content is required.' };
  }

  const ticket = await Ticket.findOne(query);
  if (!ticket) {
    return { ok: false, code: 'NOT_FOUND', message: 'Ticket not found.' };
  }

  ticket.notes.push({
    authorId: userId,
    authorRole: 'customer',
    content: cleanContent,
    createdAt: new Date(),
  });

  if (ticket.status === 'awaiting_customer' || ticket.status === 'closed') {
    ticket.status = ticket.assignedTo ? 'in_progress' : 'open';
  }

  await ticket.save();
  return {
    ok: true,
    ticket: formatTicket(ticket),
  };
};
