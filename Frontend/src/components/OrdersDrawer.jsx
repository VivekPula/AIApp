import { useEffect, useState } from 'react';
import { request } from '../api';

const ORDER_STATUS_STYLES = {
  placed: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]',
  confirmed: 'bg-[#E6EFE9] text-[#1E4D3B] border-[#B6DEC5]',
  shipped: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  out_for_delivery: 'bg-[#FDF4E3] text-[#92400E] border-[#FDE68A]',
  delivered: 'bg-[var(--status-resolved-bg)] text-[var(--status-resolved-ink)] border-[var(--status-resolved-border)]',
  cancelled: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] border-[var(--status-danger-border)]',
  returned: 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] border-[var(--border-hairline)]',
};

const formatDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDateTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatStatusLabel = (status) =>
  String(status || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const OrdersDrawer = ({ open, onClose, conversationId, onOrderEscalated, onAskAboutOrder }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedOrderNumber, setSelectedOrderNumber] = useState(null);

  // Cancel confirmation state
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  // Report issue state
  const [reportingOrder, setReportingOrder] = useState(null);
  const [issueType, setIssueType] = useState('missing_item');
  const [selectedItems, setSelectedItems] = useState([]);
  const [issueDescription, setIssueDescription] = useState('');
  const [issueSubmitting, setIssueSubmitting] = useState(false);

  // Payment, return & refund state
  const [billingState, setBillingState] = useState({
    orderNumber: null,
    paymentSummary: null,
    refunds: [],
    returns: [],
  });
  const [investigation, setInvestigation] = useState(null);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateDetails, setDuplicateDetails] = useState('');
  const [duplicateSubmitting, setDuplicateSubmitting] = useState(false);
  const [refundSubmitting, setRefundSubmitting] = useState(false);

  // Return request state
  const [returnOpen, setReturnOpen] = useState(false);
  const [eligibility, setEligibility] = useState(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [returnItems, setReturnItems] = useState([]);
  const [returnIssueType, setReturnIssueType] = useState('standard_return');
  const [returnReason, setReturnReason] = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  // Refund dispute state
  const [disputingRefundNumber, setDisputingRefundNumber] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeSubmitting, setDisputeSubmitting] = useState(false);

  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    const loadOrders = async () => {
      setLoading(true);
      setError('');
      setFeedback('');
      try {
        const data = await request('/api/orders');
        if (cancelled) return;
        const list = data.orders || [];
        setOrders(list);
        setSelectedOrderNumber((prev) =>
          prev && list.some((o) => o.orderNumber === prev) ? prev : list[0]?.orderNumber || null
        );
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to load orders');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadOrders();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !selectedOrderNumber) return;

    let cancelled = false;
    const loadBilling = async () => {
      const [payRes, refRes, retRes] = await Promise.all([
        request(`/api/payments/${selectedOrderNumber}`).catch(() => ({ paymentSummary: null })),
        request(`/api/refunds?orderNumber=${encodeURIComponent(selectedOrderNumber)}`).catch(() => ({
          refunds: [],
        })),
        request(`/api/returns?orderNumber=${encodeURIComponent(selectedOrderNumber)}`).catch(() => ({
          returns: [],
        })),
      ]);
      if (cancelled) return;
      setBillingState({
        orderNumber: selectedOrderNumber,
        paymentSummary: payRes.paymentSummary || null,
        refunds: refRes.refunds || [],
        returns: retRes.returns || [],
      });
    };

    loadBilling();
    return () => {
      cancelled = true;
    };
  }, [open, selectedOrderNumber]);

  if (!open) return null;

  const billingLoading = Boolean(
    selectedOrderNumber && billingState.orderNumber !== selectedOrderNumber
  );
  const paymentSummary = billingLoading ? null : billingState.paymentSummary;
  const refunds = billingLoading ? [] : billingState.refunds;
  const returnsList = billingLoading ? [] : billingState.returns;

  const selectedOrder = orders.find((o) => o.orderNumber === selectedOrderNumber) || null;
  const canCancel = selectedOrder && ['placed', 'confirmed'].includes(selectedOrder.status);

  const openCancelForm = (orderNumber) => {
    setReportingOrder(null);
    setFeedback('');
    setError('');
    setCancelReason('');
    setCancellingOrder(orderNumber);
  };

  const handleInvestigateFailed = async () => {
    if (!selectedOrder) return;
    setError('');
    try {
      const data = await request(`/api/payments/${selectedOrder.orderNumber}/investigate`);
      setInvestigation(data.investigation || null);
    } catch (err) {
      setError(err.message || 'Could not investigate failed payment');
    }
  };

  const handleReportDuplicate = async (e) => {
    e.preventDefault();
    if (!selectedOrder || duplicateSubmitting) return;
    setDuplicateSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/payments/${selectedOrder.orderNumber}/report-duplicate`, {
        method: 'POST',
        body: JSON.stringify({
          details: duplicateDetails,
          conversationId,
        }),
      });
      setDuplicateOpen(false);
      setDuplicateDetails('');
      const payRes = await request(`/api/payments/${selectedOrder.orderNumber}`);
      setBillingState((prev) => ({
        ...prev,
        orderNumber: selectedOrder.orderNumber,
        paymentSummary: payRes.paymentSummary || null,
      }));
      setFeedback(
        `Billing ticket ${data.ticket.ticketNumber} created${
          data.duplicateDetected ? ' and duplicate charge flagged' : ''
        }.`
      );
      if (onOrderEscalated) {
        onOrderEscalated(data.ticket.subject);
      }
    } catch (err) {
      setError(err.message || 'Could not report duplicate charge');
    } finally {
      setDuplicateSubmitting(false);
    }
  };

  const handleInitiateRefund = async () => {
    if (!selectedOrder || refundSubmitting) return;
    setRefundSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request('/api/refunds', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: selectedOrder.orderNumber }),
      });
      const payRes = await request(`/api/payments/${selectedOrder.orderNumber}`);
      setBillingState((prev) => ({
        ...prev,
        orderNumber: selectedOrder.orderNumber,
        paymentSummary: payRes.paymentSummary || null,
        refunds: [data.refund, ...(prev.orderNumber === selectedOrder.orderNumber ? prev.refunds : [])],
      }));
      setFeedback(
        `Refund ${data.refund.refundNumber} ($${Number(data.refund.amount).toFixed(2)}) initiated.`
      );
    } catch (err) {
      setError(err.message || 'Could not initiate refund');
    } finally {
      setRefundSubmitting(false);
    }
  };

  const handleOpenReturnForm = async () => {
    if (!selectedOrder) return;
    setCancellingOrder(null);
    setReportingOrder(null);
    setDuplicateOpen(false);
    setDisputingRefundNumber(null);
    setError('');
    setFeedback('');
    setReturnOpen(true);
    setReturnReason('');
    setReturnIssueType('standard_return');
    setEligibility(null);
    setEligibilityLoading(true);

    try {
      const data = await request(`/api/returns/${selectedOrder.orderNumber}/eligibility`);
      const elig = data.eligibility;
      setEligibility(elig);
      setReturnItems((elig?.eligibleItems || []).map((i) => i.productName));
    } catch (err) {
      setError(err.message || 'Could not check return eligibility');
    } finally {
      setEligibilityLoading(false);
    }
  };

  const handleSubmitReturn = async (e) => {
    e.preventDefault();
    if (!selectedOrder || returnSubmitting) return;
    const trimmed = returnReason.trim();
    if (!trimmed) {
      setError('Please enter a reason for the return.');
      return;
    }

    setReturnSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request('/api/returns', {
        method: 'POST',
        body: JSON.stringify({
          orderNumber: selectedOrder.orderNumber,
          items: returnItems,
          issueType: returnIssueType,
          reason: trimmed,
        }),
      });
      setBillingState((prev) => ({
        ...prev,
        orderNumber: selectedOrder.orderNumber,
        returns: [
          data.returnRequest,
          ...(prev.orderNumber === selectedOrder.orderNumber ? prev.returns : []),
        ],
      }));
      setReturnOpen(false);
      setReturnReason('');
      setFeedback(
        `Return ${data.returnRequest.returnNumber} created. Prepaid label: ${data.returnRequest.prepaidLabelCode}.`
      );
    } catch (err) {
      setError(err.message || 'Could not submit return request');
    } finally {
      setReturnSubmitting(false);
    }
  };

  const handleDisputeRefund = async (e) => {
    e.preventDefault();
    if (!disputingRefundNumber || disputeSubmitting) return;
    const trimmed = disputeReason.trim();
    if (!trimmed) {
      setError('Please explain why you are disputing this refund.');
      return;
    }

    setDisputeSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/refunds/${disputingRefundNumber}/dispute`, {
        method: 'POST',
        body: JSON.stringify({
          disputeReason: trimmed,
          conversationId,
        }),
      });
      setBillingState((prev) => ({
        ...prev,
        refunds: prev.refunds.map((r) =>
          r.refundNumber === data.refund.refundNumber ? data.refund : r
        ),
      }));
      setDisputingRefundNumber(null);
      setDisputeReason('');
      setFeedback(
        `Dispute ticket ${data.ticket.ticketNumber} created and escalated to human support.`
      );
      if (onOrderEscalated) {
        onOrderEscalated(data.ticket.subject);
      }
    } catch (err) {
      setError(err.message || 'Could not dispute refund');
    } finally {
      setDisputeSubmitting(false);
    }
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancellingOrder || cancelSubmitting) return;

    setCancelSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/orders/${cancellingOrder}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason }),
      });
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === data.order.orderNumber ? data.order : o))
      );
      setCancellingOrder(null);
      setCancelReason('');
      setFeedback(`Order ${data.order.orderNumber} has been cancelled.`);
    } catch (err) {
      setError(err.message || 'Could not cancel order');
    } finally {
      setCancelSubmitting(false);
    }
  };

  const openReportForm = (orderNumber) => {
    setCancellingOrder(null);
    setFeedback('');
    setError('');
    setIssueType('missing_item');
    setSelectedItems([]);
    setIssueDescription('');
    setReportingOrder(orderNumber);
  };

  const toggleItemSelection = (productName) => {
    setSelectedItems((prev) =>
      prev.includes(productName) ? prev.filter((item) => item !== productName) : [...prev, productName]
    );
  };

  const handleSubmitIssue = async (e) => {
    e.preventDefault();
    if (!reportingOrder || issueSubmitting) return;

    const trimmed = issueDescription.trim();
    if (!trimmed) {
      setError('Please describe what is missing or incorrect.');
      return;
    }

    setIssueSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/orders/${reportingOrder}/report-issue`, {
        method: 'POST',
        body: JSON.stringify({
          issueType,
          items: selectedItems,
          description: trimmed,
          conversationId,
        }),
      });
      setReportingOrder(null);
      setIssueDescription('');
      setSelectedItems([]);
      setFeedback(
        `Ticket ${data.ticket.ticketNumber} created and escalated to human support.`
      );
      if (onOrderEscalated) {
        onOrderEscalated(data.ticket.subject);
      }
    } catch (err) {
      setError(err.message || 'Could not submit item report');
    } finally {
      setIssueSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="orders-drawer-title"
        className="relative z-50 w-full max-w-2xl bg-[var(--bg-canvas)] border-l border-[var(--border-hairline)] h-dvh flex flex-col shadow-xl"
      >
        <header className="shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--accent)]">
              Order Management
            </p>
            <h2
              id="orders-drawer-title"
              className="font-display text-xl font-medium text-[var(--ink-primary)]"
            >
              Your Orders &amp; Tracking
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders panel"
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            Close
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-ink)]"
            >
              {error}
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className="rounded-lg border border-[var(--status-resolved-border)] bg-[var(--status-resolved-bg)] px-4 py-3 text-sm text-[var(--status-resolved-ink)]"
            >
              {feedback}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-[var(--ink-muted)] py-8 text-center">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
              <p className="text-sm font-medium text-[var(--ink-primary)]">No orders found</p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Orders placed under your account will appear here.
              </p>
            </div>
          ) : (
            <>
              {/* Order selector strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {orders.map((order) => {
                  const isSelected = order.orderNumber === selectedOrder?.orderNumber;
                  const badgeStyle =
                    ORDER_STATUS_STYLES[order.status] || ORDER_STATUS_STYLES.placed;
                  return (
                    <button
                      key={order.orderNumber}
                      type="button"
                      onClick={() => {
                        setSelectedOrderNumber(order.orderNumber);
                        setCancellingOrder(null);
                        setReportingOrder(null);
                        setInvestigation(null);
                        setDuplicateOpen(false);
                        setReturnOpen(false);
                        setDisputingRefundNumber(null);
                        setFeedback('');
                        setError('');
                      }}
                      className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--bg-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                          : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-control)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-sm font-semibold text-[var(--ink-primary)]">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                        >
                          {formatStatusLabel(order.status)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                        <span>{formatDate(order.orderedAt)}</span>
                        <span className="font-mono-code font-medium text-[var(--ink-primary)]">
                          ${Number(order.total || 0).toFixed(2)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Order Details */}
              {selectedOrder && (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-mono-code text-lg font-semibold text-[var(--ink-primary)]">
                          {selectedOrder.orderNumber}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            ORDER_STATUS_STYLES[selectedOrder.status] || ORDER_STATUS_STYLES.placed
                          }`}
                        >
                          {formatStatusLabel(selectedOrder.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        Ordered on {formatDate(selectedOrder.orderedAt)}
                        {selectedOrder.deliveredAt
                          ? ` · Delivered ${formatDate(selectedOrder.deliveredAt)}`
                          : ''}
                        {selectedOrder.cancelledAt
                          ? ` · Cancelled ${formatDate(selectedOrder.cancelledAt)}`
                          : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onAskAboutOrder?.(selectedOrder.orderNumber);
                      }}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] cursor-pointer"
                    >
                      Ask in chat
                    </button>
                  </div>

                  {/* Items */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                      Items
                    </h4>
                    <ul className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50">
                      {selectedOrder.items.map((item, idx) => (
                        <li
                          key={`${item.productName}-${idx}`}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div>
                            <span className="font-medium text-[var(--ink-primary)]">
                              {item.productName}
                            </span>
                            <span className="text-xs text-[var(--ink-muted)] ml-2">
                              ×{item.quantity}
                            </span>
                            {item.isReturnable === false && (
                              <span className="ml-2 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                                Non-returnable
                              </span>
                            )}
                          </div>
                          <span className="font-mono-code text-xs text-[var(--ink-primary)]">
                            ${Number(item.price * item.quantity).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Shipping Address */}
                  {selectedOrder.shippingAddress?.street && (
                    <div className="text-xs text-[var(--ink-secondary)]">
                      <span className="font-semibold text-[var(--ink-primary)]">Ship to: </span>
                      {selectedOrder.shippingAddress.street}, {selectedOrder.shippingAddress.city},{' '}
                      {selectedOrder.shippingAddress.state}{' '}
                      {selectedOrder.shippingAddress.postalCode}
                    </div>
                  )}

                  {/* Cancellation reason if cancelled */}
                  {selectedOrder.status === 'cancelled' && selectedOrder.cancellationReason && (
                    <div className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-ink)]">
                      <strong>Cancellation reason:</strong> {selectedOrder.cancellationReason}
                    </div>
                  )}

                  {/* Delivery Tracking Timeline */}
                  {(selectedOrder.trackingNumber || selectedOrder.trackingEvents?.length > 0) && (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                          Delivery Tracking
                        </h4>
                        {selectedOrder.trackingNumber && (
                          <span className="font-mono-code text-xs text-[var(--ink-primary)] bg-[var(--bg-subtle)] px-2 py-0.5 rounded">
                            {selectedOrder.carrier ? `${selectedOrder.carrier} · ` : ''}
                            {selectedOrder.trackingNumber}
                          </span>
                        )}
                      </div>

                      {selectedOrder.estimatedDelivery && selectedOrder.status !== 'delivered' && (
                        <p className="text-xs text-[var(--ink-secondary)] mb-3">
                          Estimated delivery:{' '}
                          <strong className="text-[var(--ink-primary)]">
                            {formatDate(selectedOrder.estimatedDelivery)}
                          </strong>
                        </p>
                      )}

                      <ol className="space-y-3 border-l-2 border-[var(--border-hairline)] ml-2 pl-4">
                        {[...(selectedOrder.trackingEvents || [])].reverse().map((ev, idx) => (
                          <li key={idx} className="relative">
                            <span
                              className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] ${
                                idx === 0 ? 'bg-[var(--accent)]' : 'bg-[var(--ink-muted)]'
                              }`}
                              aria-hidden="true"
                            />
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                                {ev.status}
                                {ev.location ? ` · ${ev.location}` : ''}
                              </span>
                              <span className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                                {formatDateTime(ev.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                              {ev.description}
                            </p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {/* Payment & Refunds */}
                  <div className="pt-2 border-t border-[var(--border-hairline)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Payment &amp; Refunds
                      </h4>
                      {paymentSummary?.hasMultiplePaidCharges && (
                        <span className="rounded-full border border-[var(--status-escalated-border)] bg-[var(--status-escalated-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--status-escalated-ink)]">
                          Multiple paid charges detected
                        </span>
                      )}
                    </div>

                    {billingLoading ? (
                      <p className="text-xs text-[var(--ink-muted)]">Loading payment details...</p>
                    ) : (
                      <>
                        {paymentSummary?.payments?.length > 0 ? (
                          <ul className="space-y-2">
                            {paymentSummary.payments.map((pay) => (
                              <li
                                key={pay.paymentRef}
                                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-mono-code font-semibold text-[var(--ink-primary)]">
                                    {pay.paymentRef}
                                  </span>
                                  <span className="text-[var(--ink-secondary)] ml-2">
                                    {formatStatusLabel(pay.method)} ·••• {pay.last4}
                                  </span>
                                  {pay.isDuplicateFlagged && (
                                    <span className="ml-2 rounded bg-[var(--status-escalated-bg)] border border-[var(--status-escalated-border)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-escalated-ink)]">
                                      Duplicate flagged
                                    </span>
                                  )}
                                  {pay.status === 'failed' && pay.failureReason && (
                                    <p className="mt-1 text-[var(--status-danger-ink)]">
                                      {pay.failureReason}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono-code font-medium text-[var(--ink-primary)]">
                                    ${Number(pay.amount).toFixed(2)}
                                  </span>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                      pay.status === 'failed'
                                        ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] border-[var(--status-danger-border)]'
                                        : pay.status === 'paid'
                                          ? 'bg-[var(--status-resolved-bg)] text-[var(--status-resolved-ink)] border-[var(--status-resolved-border)]'
                                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]'
                                    }`}
                                  >
                                    {formatStatusLabel(pay.status)}
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-[var(--ink-muted)]">No payment records found.</p>
                        )}

                        {paymentSummary?.payments?.some((p) => p.status === 'failed') && (
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={handleInvestigateFailed}
                              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] cursor-pointer"
                            >
                              Investigate failed payment
                            </button>
                            {investigation?.findings?.length > 0 && (
                              <div className="rounded-lg border border-[var(--status-escalated-border)] bg-[var(--status-escalated-bg)] p-3 text-xs text-[var(--status-escalated-ink)] space-y-1">
                                {investigation.findings.map((f) => (
                                  <div key={f.paymentRef}>
                                    <p className="font-semibold font-mono-code">
                                      {f.paymentRef} ({f.failureCode})
                                    </p>
                                    <p className="mt-0.5">{f.recommendedAction}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {refunds.length > 0 && (
                          <div className="space-y-2 pt-1">
                            {refunds.map((ref) => {
                              const steps = ['requested', 'approved', 'processing', 'completed'];
                              const activeIdx = steps.indexOf(ref.status);
                              return (
                                <div
                                  key={ref.refundNumber}
                                  className="rounded-lg border border-[var(--status-resolved-border)] bg-[var(--status-resolved-bg)]/45 px-3.5 py-3 text-xs space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono-code font-semibold text-[var(--ink-primary)]">
                                      {ref.refundNumber} · ${Number(ref.amount).toFixed(2)}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                          ref.status === 'disputed'
                                            ? 'bg-[var(--status-escalated-bg)] text-[var(--status-escalated-ink)] border-[var(--status-escalated-border)]'
                                            : 'bg-white text-[var(--ink-primary)] border-[var(--border-hairline)]'
                                        }`}
                                      >
                                        {formatStatusLabel(ref.status)}
                                      </span>
                                      {ref.status !== 'disputed' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setDisputingRefundNumber(ref.refundNumber);
                                            setDisputeReason('');
                                          }}
                                          className="text-[11px] font-semibold text-[var(--status-danger-ink)] underline underline-offset-2 cursor-pointer"
                                        >
                                          Dispute
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {activeIdx >= 0 && (
                                    <div className="grid grid-cols-4 gap-1.5 pt-1" aria-label="Refund progress">
                                      {steps.map((step, idx) => (
                                        <div key={step} className="space-y-1">
                                          <div
                                            className={`h-1.5 rounded-full ${
                                              idx <= activeIdx
                                                ? 'bg-[var(--accent)]'
                                                : 'bg-[var(--border-hairline)]'
                                            }`}
                                          />
                                          <span className="block text-[10px] text-[var(--ink-muted)] capitalize">
                                            {step}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  <p className="text-[var(--ink-secondary)]">{ref.reason}</p>
                                  {ref.disputeReason && (
                                    <p className="text-[var(--status-escalated-ink)]">
                                      <strong>Dispute:</strong> {ref.disputeReason}
                                    </p>
                                  )}
                                  {ref.estimatedArrival && ref.status !== 'completed' && (
                                    <p className="text-[11px] text-[var(--ink-muted)]">
                                      Estimated arrival: {formatDate(ref.estimatedArrival)}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {returnsList.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                              Returns
                            </p>
                            {returnsList.map((ret) => (
                              <div
                                key={ret.returnNumber}
                                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono-code font-semibold text-[var(--ink-primary)]">
                                    {ret.returnNumber}
                                  </span>
                                  <span className="rounded-full border border-[var(--border-hairline)] bg-white px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
                                    {formatStatusLabel(ret.status)}
                                  </span>
                                </div>
                                <p className="text-[var(--ink-secondary)]">
                                  Items: {(ret.items || []).map((i) => i.productName).join(', ')}
                                </p>
                                <div className="flex flex-wrap gap-3 text-[11px] text-[var(--ink-muted)]">
                                  {ret.prepaidLabelCode && (
                                    <span className="font-mono-code text-[var(--ink-primary)]">
                                      Label: {ret.prepaidLabelCode}
                                    </span>
                                  )}
                                  <span>
                                    Return shipping fee: ${Number(ret.returnShippingFee || 0).toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap gap-2.5">
                    {canCancel && cancellingOrder !== selectedOrder.orderNumber && (
                      <button
                        type="button"
                        onClick={() => openCancelForm(selectedOrder.orderNumber)}
                        className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--status-danger-ink)] hover:opacity-90 cursor-pointer"
                      >
                        Cancel order
                      </button>
                    )}

                    {selectedOrder.status === 'cancelled' &&
                      refunds.length === 0 &&
                      paymentSummary?.payments?.some((p) => p.status === 'paid') && (
                        <button
                          type="button"
                          onClick={handleInitiateRefund}
                          disabled={refundSubmitting}
                          className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                        >
                          {refundSubmitting ? 'Initiating...' : 'Initiate refund'}
                        </button>
                      )}

                    {paymentSummary?.payments?.some((p) => p.status === 'paid') && !duplicateOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingOrder(null);
                          setReportingOrder(null);
                          setDuplicateOpen(true);
                        }}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)] cursor-pointer"
                      >
                        Report duplicate charge
                      </button>
                    )}

                    {selectedOrder.status === 'delivered' &&
                      returnsList.filter((r) => r.status !== 'rejected').length === 0 &&
                      !returnOpen && (
                        <button
                          type="button"
                          onClick={handleOpenReturnForm}
                          className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
                        >
                          Request return
                        </button>
                      )}

                    {selectedOrder.status !== 'cancelled' &&
                      reportingOrder !== selectedOrder.orderNumber && (
                        <button
                          type="button"
                          onClick={() => openReportForm(selectedOrder.orderNumber)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)] cursor-pointer"
                        >
                          Report missing / wrong item
                        </button>
                      )}
                  </div>

                  {/* Dispute Refund Form */}
                  {disputingRefundNumber && (
                    <form
                      onSubmit={handleDisputeRefund}
                      className="rounded-xl border border-[var(--status-escalated-border)] bg-[var(--status-escalated-bg)] p-4 space-y-3"
                    >
                      <p className="text-sm font-semibold text-[var(--status-escalated-ink)]">
                        Dispute refund {disputingRefundNumber}
                      </p>
                      <div>
                        <label
                          htmlFor="dispute-reason"
                          className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                        >
                          Reason for dispute <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
                        </label>
                        <textarea
                          id="dispute-reason"
                          rows={2}
                          required
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="Incorrect fee deducted or refund has not arrived..."
                          className="field-input bg-white"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={disputeSubmitting}
                          className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                        >
                          {disputeSubmitting ? 'Escalating...' : 'Submit dispute'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDisputingRefundNumber(null)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Return Request Form */}
                  {returnOpen && (
                    <form
                      onSubmit={handleSubmitReturn}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          Return request for {selectedOrder.orderNumber}
                        </p>
                        {eligibility?.eligible && (
                          <span className="font-mono-code text-[11px] text-[var(--status-resolved-ink)]">
                            {eligibility.daysRemaining}d left in window
                          </span>
                        )}
                      </div>

                      {eligibilityLoading ? (
                        <p className="text-xs text-[var(--ink-muted)]">Checking return eligibility...</p>
                      ) : !eligibility?.eligible ? (
                        <div className="space-y-2">
                          <p className="text-xs text-[var(--status-danger-ink)]">
                            {eligibility?.reason || 'This order is not eligible for a return.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setReturnOpen(false)}
                            className="rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      ) : (
                        <>
                          {eligibility.nonReturnableItems?.length > 0 && (
                            <p className="text-[11px] text-[var(--ink-secondary)]">
                              Non-returnable (excluded):{' '}
                              {eligibility.nonReturnableItems.map((i) => i.productName).join(', ')}
                            </p>
                          )}

                          <fieldset>
                            <legend className="text-xs font-medium text-[var(--ink-primary)] mb-1.5">
                              Eligible items to return
                            </legend>
                            <div className="space-y-1.5 text-xs">
                              {eligibility.eligibleItems.map((item) => (
                                <label
                                  key={item.productName}
                                  className="flex items-center gap-2 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={returnItems.includes(item.productName)}
                                    onChange={() =>
                                      setReturnItems((prev) =>
                                        prev.includes(item.productName)
                                          ? prev.filter((x) => x !== item.productName)
                                          : [...prev, item.productName]
                                      )
                                    }
                                  />
                                  <span>
                                    {item.productName} (×{item.quantity})
                                  </span>
                                </label>
                              ))}
                            </div>
                          </fieldset>

                          <div>
                            <label
                              htmlFor="return-issue-type"
                              className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                            >
                              Return type
                            </label>
                            <select
                              id="return-issue-type"
                              value={returnIssueType}
                              onChange={(e) => setReturnIssueType(e.target.value)}
                              className="field-input bg-white"
                            >
                              <option value="standard_return">Standard return ($6.00 shipping fee)</option>
                              <option value="damaged">Item arrived damaged ($0.00 fee)</option>
                              <option value="defective">Item is defective ($0.00 fee)</option>
                              <option value="wrong_item">Wrong item received ($0.00 fee)</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="return-reason"
                              className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                            >
                              Reason <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
                            </label>
                            <textarea
                              id="return-reason"
                              rows={2}
                              required
                              value={returnReason}
                              onChange={(e) => setReturnReason(e.target.value)}
                              placeholder="Tell us why you are returning this item..."
                              className="field-input bg-white"
                            />
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="submit"
                              disabled={returnSubmitting || returnItems.length === 0}
                              className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                            >
                              {returnSubmitting ? 'Submitting...' : 'Submit return request'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setReturnOpen(false)}
                              className="rounded-lg border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      )}
                    </form>
                  )}

                  {/* Report Duplicate Charge Form */}
                  {duplicateOpen && (
                    <form
                      onSubmit={handleReportDuplicate}
                      className="rounded-xl border border-[var(--status-escalated-border)] bg-[var(--status-escalated-bg)] p-4 space-y-3"
                    >
                      <p className="text-sm font-semibold text-[var(--status-escalated-ink)]">
                        Report duplicate charge on {selectedOrder.orderNumber}
                      </p>
                      <div>
                        <label
                          htmlFor="duplicate-details"
                          className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                        >
                          Statement details (optional)
                        </label>
                        <input
                          id="duplicate-details"
                          type="text"
                          value={duplicateDetails}
                          onChange={(e) => setDuplicateDetails(e.target.value)}
                          placeholder="Two identical charges appeared on my card..."
                          className="field-input bg-white"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={duplicateSubmitting}
                          className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                        >
                          {duplicateSubmitting ? 'Submitting...' : 'Submit billing report'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDuplicateOpen(false)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Cancel Order Confirmation Form */}
                  {cancellingOrder === selectedOrder.orderNumber && (
                    <form
                      onSubmit={handleConfirmCancel}
                      className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4 space-y-3"
                    >
                      <p className="text-sm font-semibold text-[var(--status-danger-ink)]">
                        Confirm cancellation of {selectedOrder.orderNumber}
                      </p>
                      <div>
                        <label
                          htmlFor="cancel-reason"
                          className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                        >
                          Reason (optional)
                        </label>
                        <input
                          id="cancel-reason"
                          type="text"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Ordered by mistake, found another item..."
                          className="field-input bg-white"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={cancelSubmitting}
                          className="rounded-lg bg-[var(--status-danger-ink)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          {cancelSubmitting ? 'Cancelling...' : 'Confirm cancellation'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancellingOrder(null)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                        >
                          Keep order
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Report Missing / Incorrect Item Form */}
                  {reportingOrder === selectedOrder.orderNumber && (
                    <form
                      onSubmit={handleSubmitIssue}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3.5"
                    >
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        Report an item issue on {selectedOrder.orderNumber}
                      </p>

                      <fieldset>
                        <legend className="text-xs font-medium text-[var(--ink-primary)] mb-1.5">
                          Issue type
                        </legend>
                        <div className="flex flex-wrap gap-3 text-xs">
                          {[
                            { value: 'missing_item', label: 'Missing item' },
                            { value: 'incorrect_item', label: 'Incorrect item' },
                            { value: 'damaged_item', label: 'Damaged item' },
                          ].map((opt) => (
                            <label key={opt.value} className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name="issueType"
                                value={opt.value}
                                checked={issueType === opt.value}
                                onChange={(e) => setIssueType(e.target.value)}
                              />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      <fieldset>
                        <legend className="text-xs font-medium text-[var(--ink-primary)] mb-1.5">
                          Affected items
                        </legend>
                        <div className="space-y-1.5 text-xs">
                          {selectedOrder.items.map((item) => (
                            <label
                              key={item.productName}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={selectedItems.includes(item.productName)}
                                onChange={() => toggleItemSelection(item.productName)}
                              />
                              <span>
                                {item.productName} (×{item.quantity})
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      <div>
                        <label
                          htmlFor="issue-description"
                          className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                        >
                          Details <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
                        </label>
                        <textarea
                          id="issue-description"
                          rows={2}
                          required
                          value={issueDescription}
                          onChange={(e) => setIssueDescription(e.target.value)}
                          placeholder="Describe what was missing, wrong, or damaged..."
                          className="field-input bg-white"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={issueSubmitting}
                          className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                        >
                          {issueSubmitting ? 'Submitting...' : 'Submit claim'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setReportingOrder(null)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default OrdersDrawer;
