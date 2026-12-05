import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { request } from '../api';
import BrandMark from '../components/BrandMark';

const formatLabel = (val) =>
  String(val || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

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

const fetchQueueData = async () => {
  const [meData, queueData] = await Promise.all([
    request('/api/auth/me').catch(() => null),
    request('/api/support/queue'),
  ]);
  return {
    user: meData?.user || null,
    queue: queueData,
  };
};

const SupportPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('tickets');
  const [queue, setQueue] = useState({
    tickets: [],
    conversations: [],
    returns: [],
    refunds: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Selected ticket & staff note
  const [selectedTicketNum, setSelectedTicketNum] = useState(null);
  const [staffNote, setStaffNote] = useState('');
  const [savingTicket, setSavingTicket] = useState(false);

  // Selected escalated conversation & reply
  const [selectedConvId, setSelectedConvId] = useState(null);
  const [convDetail, setConvDetail] = useState(null);
  const [convReply, setConvReply] = useState('');
  const [resolveOnReply, setResolveOnReply] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    let cancelled = false;
    const init = async () => {
      try {
        const res = await fetchQueueData();
        if (cancelled) return;
        if (res.user) setUser(res.user);
        setQueue(res.queue);
        setSelectedTicketNum(res.queue.tickets?.[0]?.ticketNumber || null);
        setSelectedConvId(res.queue.conversations?.[0]?._id || null);
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
          return;
        }
        if (err.status === 403) setForbidden(true);
        setError(err.message || 'Failed to load support queue');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (tab !== 'chats' || !selectedConvId) return;

    let cancelled = false;
    const loadConv = async () => {
      try {
        const data = await request(`/api/support/conversations/${selectedConvId}`);
        if (!cancelled) setConvDetail(data);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load conversation');
      }
    };

    loadConv();
    return () => {
      cancelled = true;
    };
  }, [tab, selectedConvId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError('');
    setFeedback('');
    try {
      const res = await fetchQueueData();
      if (res.user) setUser(res.user);
      setQueue(res.queue);
    } catch (err) {
      setError(err.message || 'Failed to refresh queue');
    } finally {
      setRefreshing(false);
    }
  };

  const handleTicketUpdate = async (ticketNumber, payload) => {
    setSavingTicket(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/support/tickets/${ticketNumber}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setQueue((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.ticketNumber === data.ticket.ticketNumber ? { ...t, ...data.ticket } : t
        ),
      }));
      setFeedback(`Updated ${data.ticket.ticketNumber}.`);
    } catch (err) {
      setError(err.message || 'Could not update ticket');
    } finally {
      setSavingTicket(false);
    }
  };

  const handleAddStaffNote = async (e) => {
    e.preventDefault();
    if (!selectedTicket || !staffNote.trim() || savingTicket) return;
    setSavingTicket(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/support/tickets/${selectedTicket.ticketNumber}/notes`, {
        method: 'POST',
        body: JSON.stringify({ content: staffNote.trim() }),
      });
      setQueue((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.ticketNumber === data.ticket.ticketNumber ? { ...t, ...data.ticket } : t
        ),
      }));
      setStaffNote('');
      setFeedback(`Reply sent on ${data.ticket.ticketNumber}.`);
    } catch (err) {
      setError(err.message || 'Could not add staff note');
    } finally {
      setSavingTicket(false);
    }
  };

  const handleSendChatReply = async (e) => {
    e.preventDefault();
    if (!selectedConvId || !convReply.trim() || sendingReply) return;
    setSendingReply(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/support/conversations/${selectedConvId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ content: convReply.trim(), resolve: resolveOnReply }),
      });
      setConvDetail((prev) =>
        prev
          ? {
              ...prev,
              conversation: data.conversation,
              messages: [...(prev.messages || []), data.message],
            }
          : prev
      );
      setQueue((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c._id === data.conversation._id ? { ...c, status: data.conversation.status } : c
        ),
      }));
      setConvReply('');
      setFeedback(
        resolveOnReply ? 'Reply posted and conversation marked resolved.' : 'Reply posted to chat.'
      );
    } catch (err) {
      setError(err.message || 'Could not post reply');
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateReturnStatus = async (returnNumber, status) => {
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/support/returns/${returnNumber}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setQueue((prev) => ({
        ...prev,
        returns: prev.returns.map((r) =>
          r.returnNumber === data.returnRequest.returnNumber ? { ...r, ...data.returnRequest } : r
        ),
      }));
      setFeedback(`Return ${returnNumber} marked ${status}.`);
    } catch (err) {
      setError(err.message || 'Could not update return status');
    }
  };

  const handleUpdateRefundStatus = async (refundNumber, status) => {
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/support/refunds/${refundNumber}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setQueue((prev) => ({
        ...prev,
        refunds: prev.refunds.map((r) =>
          r.refundNumber === data.refund.refundNumber ? { ...r, ...data.refund } : r
        ),
      }));
      setFeedback(`Refund ${refundNumber} marked ${status}.`);
    } catch (err) {
      setError(err.message || 'Could not update refund status');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const selectedTicket =
    queue.tickets.find((t) => t.ticketNumber === selectedTicketNum) || null;

  return (
    <div className="min-h-screen bg-paper-canvas flex flex-col">
      <header className="bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="w-8 h-8 text-[var(--accent)]" />
            <div>
              <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                Customer Support
              </span>
              <span className="block font-mono-code text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Support Staff Workbench
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
              >
                Admin Stats
              </Link>
            )}
            {user?.email && (
              <span className="hidden sm:inline text-xs text-[var(--ink-secondary)]">
                {user.email}
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
            <div>
              <h1 className="font-display text-3xl font-medium text-[var(--ink-primary)]">
                Agent Queue
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Respond to escalated chats, manage customer tickets, and process returns or refunds.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || refreshing}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 cursor-pointer self-start sm:self-auto"
            >
              {refreshing ? 'Refreshing...' : 'Refresh queue'}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-ink)]"
            >
              <p>{error}</p>
              {forbidden && (
                <Link
                  to="/chat"
                  className="mt-3 inline-block rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
                >
                  Return to Support Chat
                </Link>
              )}
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className="rounded-xl border border-[var(--status-resolved-border)] bg-[var(--status-resolved-bg)] px-4 py-3 text-sm text-[var(--status-resolved-ink)]"
            >
              {feedback}
            </div>
          )}

          {!forbidden && !loading && (
            <>
              <nav aria-label="Queue sections" className="flex flex-wrap gap-2">
                {[
                  { id: 'tickets', label: `Tickets (${queue.tickets.length})` },
                  { id: 'chats', label: `Escalated & Open Chats (${queue.conversations.length})` },
                  { id: 'returns', label: `Returns & Refunds (${queue.returns.length + queue.refunds.length})` },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                      tab === item.id
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              {tab === 'tickets' && (
                <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5">
                  <div className="space-y-2.5">
                    {queue.tickets.length === 0 ? (
                      <p className="text-sm text-[var(--ink-muted)]">No tickets in queue.</p>
                    ) : (
                      queue.tickets.map((tkt) => (
                        <button
                          key={tkt.ticketNumber}
                          type="button"
                          onClick={() => setSelectedTicketNum(tkt.ticketNumber)}
                          className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                            tkt.ticketNumber === selectedTicket?.ticketNumber
                              ? 'bg-[var(--bg-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                              : 'bg-[var(--bg-surface)] border-[var(--border-hairline)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-code text-xs font-semibold text-[var(--ink-primary)]">
                              {tkt.ticketNumber}
                            </span>
                            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium">
                              {formatLabel(tkt.status)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-[var(--ink-primary)] truncate">
                            {tkt.subject}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] truncate">
                            {tkt.customer?.email || 'Customer'} · {formatLabel(tkt.priority)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>

                  {selectedTicket && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                        <div>
                          <span className="font-mono-code text-xs font-semibold text-[var(--accent)]">
                            {selectedTicket.ticketNumber}
                            {selectedTicket.orderNumber ? ` · ${selectedTicket.orderNumber}` : ''}
                          </span>
                          <h2 className="font-display text-xl font-medium text-[var(--ink-primary)] mt-0.5">
                            {selectedTicket.subject}
                          </h2>
                          <p className="text-xs text-[var(--ink-muted)]">
                            Customer: {selectedTicket.customer?.name || 'Customer'} (
                            {selectedTicket.customer?.email || 'N/A'})
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={savingTicket}
                            onClick={() =>
                              handleTicketUpdate(selectedTicket.ticketNumber, { assignToMe: true })
                            }
                            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] cursor-pointer"
                          >
                            Assign to me
                          </button>
                          <select
                            aria-label="Ticket status"
                            value={selectedTicket.status}
                            disabled={savingTicket}
                            onChange={(e) =>
                              handleTicketUpdate(selectedTicket.ticketNumber, {
                                status: e.target.value,
                              })
                            }
                            className="rounded-lg border border-[var(--border-control)] bg-white px-2.5 py-1.5 text-xs font-medium"
                          >
                            {[
                              'open',
                              'in_progress',
                              'escalated',
                              'awaiting_customer',
                              'resolved',
                              'closed',
                            ].map((s) => (
                              <option key={s} value={s}>
                                {formatLabel(s)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                        {(selectedTicket.notes || []).map((note, idx) => (
                          <div
                            key={idx}
                            className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                              note.authorRole === 'customer'
                                ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70'
                                : 'border-[#B6DEC5] bg-[#E6EFE9]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold capitalize">{note.authorRole}</span>
                              <span className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                                {formatDateTime(note.createdAt)}
                              </span>
                            </div>
                            <p className="whitespace-pre-wrap">{note.content}</p>
                          </div>
                        ))}
                      </div>

                      <form onSubmit={handleAddStaffNote} className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                        <label
                          htmlFor="staff-ticket-note"
                          className="block text-xs font-medium text-[var(--ink-primary)]"
                        >
                          Post response to customer ticket
                        </label>
                        <textarea
                          id="staff-ticket-note"
                          rows={2}
                          value={staffNote}
                          onChange={(e) => setStaffNote(e.target.value)}
                          placeholder="Write an update or resolution for the customer..."
                          className="field-input"
                        />
                        <button
                          type="submit"
                          disabled={savingTicket || !staffNote.trim()}
                          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                        >
                          Send note
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {tab === 'chats' && (
                <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5">
                  <div className="space-y-2.5">
                    {queue.conversations.length === 0 ? (
                      <p className="text-sm text-[var(--ink-muted)]">No escalated or open chats.</p>
                    ) : (
                      queue.conversations.map((conv) => (
                        <button
                          key={conv._id}
                          type="button"
                          onClick={() => setSelectedConvId(conv._id)}
                          className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                            conv._id === selectedConvId
                              ? 'bg-[var(--bg-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                              : 'bg-[var(--bg-surface)] border-[var(--border-hairline)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[var(--ink-primary)] truncate">
                              {conv.customer?.name || 'Customer'}
                            </span>
                            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium">
                              {formatLabel(conv.status)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--ink-secondary)] truncate">
                            {conv.summary || conv.title || 'Support conversation'}
                          </p>
                        </button>
                      ))
                    )}
                  </div>

                  {convDetail?.conversation && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                      <div className="pb-3 border-b border-[var(--border-hairline)]">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-lg font-medium text-[var(--ink-primary)]">
                            {convDetail.conversation.userId?.name || 'Customer'} (
                            {convDetail.conversation.userId?.email || 'N/A'})
                          </h2>
                          <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium">
                            {formatLabel(convDetail.conversation.status)}
                          </span>
                        </div>
                        {convDetail.conversation.summary && (
                          <p className="mt-1 text-xs text-[var(--status-escalated-ink)]">
                            Escalation summary: {convDetail.conversation.summary}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                        {(convDetail.messages || []).map((msg) => (
                          <div
                            key={msg._id}
                            className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                              msg.role === 'user'
                                ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                                : 'border-[#B6DEC5] bg-[#E6EFE9]/50'
                            }`}
                          >
                            <span className="font-semibold capitalize block mb-0.5">
                              {msg.role === 'user' ? 'Customer' : 'Assistant / Support'}
                            </span>
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        ))}
                      </div>

                      <form onSubmit={handleSendChatReply} className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                        <label
                          htmlFor="support-chat-reply"
                          className="block text-xs font-medium text-[var(--ink-primary)]"
                        >
                          Reply directly in customer chat
                        </label>
                        <textarea
                          id="support-chat-reply"
                          rows={2}
                          value={convReply}
                          onChange={(e) => setConvReply(e.target.value)}
                          placeholder="Type your response to the customer..."
                          className="field-input"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-primary)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={resolveOnReply}
                              onChange={(e) => setResolveOnReply(e.target.checked)}
                            />
                            <span>Mark conversation resolved after sending</span>
                          </label>
                          <button
                            type="submit"
                            disabled={sendingReply || !convReply.trim()}
                            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                          >
                            {sendingReply ? 'Sending...' : 'Send reply'}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {tab === 'returns' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
                    <h2 className="font-display text-lg font-medium text-[var(--ink-primary)]">
                      Return Requests
                    </h2>
                    {queue.returns.length === 0 ? (
                      <p className="text-xs text-[var(--ink-muted)]">No return requests.</p>
                    ) : (
                      queue.returns.map((ret) => (
                        <div
                          key={ret.returnNumber}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3.5 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-code font-semibold text-[var(--ink-primary)]">
                              {ret.returnNumber} · {ret.orderNumber}
                            </span>
                            <select
                              aria-label={`Return status for ${ret.returnNumber}`}
                              value={ret.status}
                              onChange={(e) =>
                                handleUpdateReturnStatus(ret.returnNumber, e.target.value)
                              }
                              className="rounded border border-[var(--border-control)] bg-white px-2 py-1 text-xs"
                            >
                              {[
                                'requested',
                                'label_issued',
                                'in_transit',
                                'received',
                                'inspected',
                                'approved',
                                'rejected',
                              ].map((s) => (
                                <option key={s} value={s}>
                                  {formatLabel(s)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <p className="text-[var(--ink-secondary)]">
                            {ret.customer?.email} · {ret.reason}
                          </p>
                        </div>
                      ))
                    )}
                  </section>

                  <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
                    <h2 className="font-display text-lg font-medium text-[var(--ink-primary)]">
                      Refunds
                    </h2>
                    {queue.refunds.length === 0 ? (
                      <p className="text-xs text-[var(--ink-muted)]">No refunds.</p>
                    ) : (
                      queue.refunds.map((ref) => (
                        <div
                          key={ref.refundNumber}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3.5 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-code font-semibold text-[var(--ink-primary)]">
                              {ref.refundNumber} · ${Number(ref.amount).toFixed(2)} ({ref.orderNumber})
                            </span>
                            <select
                              aria-label={`Refund status for ${ref.refundNumber}`}
                              value={ref.status}
                              onChange={(e) =>
                                handleUpdateRefundStatus(ref.refundNumber, e.target.value)
                              }
                              className="rounded border border-[var(--border-control)] bg-white px-2 py-1 text-xs"
                            >
                              {[
                                'requested',
                                'approved',
                                'processing',
                                'completed',
                                'disputed',
                                'rejected',
                              ].map((s) => (
                                <option key={s} value={s}>
                                  {formatLabel(s)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <p className="text-[var(--ink-secondary)]">
                            {ref.customer?.email} · {ref.reason}
                          </p>
                          {ref.disputeReason && (
                            <p className="text-[var(--status-escalated-ink)]">
                              <strong>Dispute:</strong> {ref.disputeReason}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default SupportPage;
