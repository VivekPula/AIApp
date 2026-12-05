import { useEffect, useState } from 'react';
import { request } from '../api';

const TICKET_STATUS_STYLES = {
  open: 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]',
  in_progress: 'bg-[#E6EFE9] text-[#1E4D3B] border-[#B6DEC5]',
  escalated: 'bg-[var(--status-escalated-bg)] text-[var(--status-escalated-ink)] border-[var(--status-escalated-border)]',
  awaiting_customer: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  resolved: 'bg-[var(--status-resolved-bg)] text-[var(--status-resolved-ink)] border-[var(--status-resolved-border)]',
  closed: 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] border-[var(--border-hairline)]',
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

const formatLabel = (val) =>
  String(val || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const TicketsDrawer = ({ open, onClose, conversationId }) => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // New ticket / complaint form
  const [category, setCategory] = useState('complaint');
  const [priority, setPriority] = useState('medium');
  const [orderNumber, setOrderNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Add note state
  const [noteText, setNoteText] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);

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
    const loadTickets = async () => {
      setLoading(true);
      setError('');
      setFeedback('');
      try {
        const data = await request('/api/tickets');
        if (cancelled) return;
        const list = data.tickets || [];
        setTickets(list);
        setSelectedNumber((prev) =>
          prev && list.some((t) => t.ticketNumber === prev) ? prev : list[0]?.ticketNumber || null
        );
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load tickets');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadTickets();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const selectedTicket = tickets.find((t) => t.ticketNumber === selectedNumber) || null;

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const cleanSub = subject.trim();
    const cleanDesc = description.trim();
    if (!cleanSub || !cleanDesc) {
      setError('Subject and description are required.');
      return;
    }

    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({
          category,
          priority,
          orderNumber: orderNumber.trim() || null,
          subject: cleanSub,
          description: cleanDesc,
          conversationId,
        }),
      });
      setTickets((prev) => [data.ticket, ...prev]);
      setSelectedNumber(data.ticket.ticketNumber);
      setCreating(false);
      setSubject('');
      setDescription('');
      setOrderNumber('');
      setFeedback(`Ticket ${data.ticket.ticketNumber} created.`);
    } catch (err) {
      setError(err.message || 'Could not create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!selectedTicket || noteSubmitting) return;
    const trimmed = noteText.trim();
    if (!trimmed) return;

    setNoteSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const data = await request(`/api/tickets/${selectedTicket.ticketNumber}/notes`, {
        method: 'POST',
        body: JSON.stringify({ content: trimmed }),
      });
      setTickets((prev) =>
        prev.map((t) => (t.ticketNumber === data.ticket.ticketNumber ? data.ticket : t))
      );
      setNoteText('');
      setFeedback(`Added update to ${data.ticket.ticketNumber}.`);
    } catch (err) {
      setError(err.message || 'Could not add note');
    } finally {
      setNoteSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="tickets-drawer-title"
        className="relative z-50 w-full max-w-2xl bg-[var(--bg-canvas)] border-l border-[var(--border-hairline)] h-dvh flex flex-col shadow-xl"
      >
        <header className="shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--accent)]">
              Complaint &amp; Ticket Desk
            </p>
            <h2
              id="tickets-drawer-title"
              className="font-display text-xl font-medium text-[var(--ink-primary)]"
            >
              Your Support Tickets
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCreating((prev) => !prev);
                setError('');
                setFeedback('');
              }}
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              {creating ? 'View tickets' : '+ File complaint / ticket'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tickets panel"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Close
            </button>
          </div>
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

          {creating ? (
            <form
              onSubmit={handleCreateTicket}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
            >
              <h3 className="font-display text-lg font-medium text-[var(--ink-primary)]">
                Register a complaint or support ticket
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="ticket-category"
                    className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="ticket-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="field-input"
                  >
                    <option value="complaint">Complaint</option>
                    <option value="missing_or_wrong_item">Missing / wrong item</option>
                    <option value="billing_duplicate">Billing / duplicate charge</option>
                    <option value="refund_dispute">Refund dispute</option>
                    <option value="general">General inquiry</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ticket-priority"
                    className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                  >
                    Priority
                  </label>
                  <select
                    id="ticket-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="field-input"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ticket-order"
                    className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                  >
                    Order # (optional)
                  </label>
                  <input
                    id="ticket-order"
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="ORD-1001"
                    className="field-input"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ticket-subject"
                  className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                >
                  Subject <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
                </label>
                <input
                  id="ticket-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary of your issue"
                  className="field-input"
                />
              </div>

              <div>
                <label
                  htmlFor="ticket-description"
                  className="block text-xs font-medium text-[var(--ink-primary)] mb-1"
                >
                  Description <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
                </label>
                <textarea
                  id="ticket-description"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share all relevant details so our team can resolve this quickly..."
                  className="field-input"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit ticket'}
                </button>
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : loading ? (
            <p className="text-sm text-[var(--ink-muted)] py-8 text-center">Loading tickets...</p>
          ) : tickets.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
              <p className="text-sm font-medium text-[var(--ink-primary)]">No tickets yet</p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Use &ldquo;+ File complaint / ticket&rdquo; to register a formal support ticket.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {tickets.map((tkt) => {
                  const isSelected = tkt.ticketNumber === selectedTicket?.ticketNumber;
                  const style = TICKET_STATUS_STYLES[tkt.status] || TICKET_STATUS_STYLES.open;
                  return (
                    <button
                      key={tkt.ticketNumber}
                      type="button"
                      onClick={() => {
                        setSelectedNumber(tkt.ticketNumber);
                        setError('');
                        setFeedback('');
                      }}
                      className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--bg-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                          : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-control)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-xs font-semibold text-[var(--ink-primary)]">
                          {tkt.ticketNumber}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${style}`}>
                          {formatLabel(tkt.status)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-[var(--ink-primary)] truncate">
                        {tkt.subject}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {formatLabel(tkt.category)} · {formatLabel(tkt.priority)}
                        {tkt.orderNumber ? ` · ${tkt.orderNumber}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>

              {selectedTicket && (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-code text-sm font-semibold text-[var(--ink-primary)]">
                          {selectedTicket.ticketNumber}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            TICKET_STATUS_STYLES[selectedTicket.status] || TICKET_STATUS_STYLES.open
                          }`}
                        >
                          {formatLabel(selectedTicket.status)}
                        </span>
                        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                          {formatLabel(selectedTicket.priority)} priority
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-medium text-[var(--ink-primary)]">
                        {selectedTicket.subject}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {formatLabel(selectedTicket.category)}
                        {selectedTicket.orderNumber ? ` · Order ${selectedTicket.orderNumber}` : ''}
                        {` · Updated ${formatDateTime(selectedTicket.updatedAt)}`}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                      Updates &amp; Notes
                    </h4>
                    <div className="space-y-2.5">
                      {(selectedTicket.notes || []).map((note, idx) => (
                        <div
                          key={idx}
                          className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                            note.authorRole === 'customer'
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70'
                              : 'border-[#B6DEC5] bg-[#E6EFE9]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-semibold text-[var(--ink-primary)] capitalize">
                              {note.authorRole === 'customer' ? 'You' : `${note.authorRole} agent`}
                            </span>
                            <span className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                              {formatDateTime(note.createdAt)}
                            </span>
                          </div>
                          <p className="text-[var(--ink-primary)] whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleAddNote} className="pt-2 border-t border-[var(--border-hairline)] space-y-2.5">
                    <label
                      htmlFor="ticket-note-input"
                      className="block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Add information to this ticket
                    </label>
                    <textarea
                      id="ticket-note-input"
                      rows={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add extra order details, dates, or a follow-up question..."
                      className="field-input"
                    />
                    <button
                      type="submit"
                      disabled={noteSubmitting || !noteText.trim()}
                      className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                    >
                      {noteSubmitting ? 'Sending...' : 'Add update'}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default TicketsDrawer;
