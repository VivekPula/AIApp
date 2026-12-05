import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request } from '../api';
import BrandMark from '../components/BrandMark';
import OrdersDrawer from '../components/OrdersDrawer';
import TicketsDrawer from '../components/TicketsDrawer';

const STATUS_META = {
  active: {
    label: 'Open',
    dot: 'bg-[#1E4D3B]',
    pill: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]',
  },
  resolved: {
    label: 'Resolved by AI',
    dot: 'bg-[#166534]',
    pill: 'bg-[var(--status-resolved-bg)] text-[var(--status-resolved-ink)] border-[var(--status-resolved-border)]',
  },
  escalated: {
    label: 'Escalated to human',
    dot: 'bg-[#D97706]',
    pill: 'bg-[var(--status-escalated-bg)] text-[var(--status-escalated-ink)] border-[var(--status-escalated-border)]',
  },
  closed: {
    label: 'Closed',
    dot: 'bg-[#706B60]',
    pill: 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] border-[var(--border-hairline)]',
  },
};

const STARTER_PROMPTS = [
  {
    category: 'Orders',
    text: 'Where is my latest order?',
  },
  {
    category: 'Returns',
    text: 'What is your return and refund policy?',
  },
  {
    category: 'Cancellations',
    text: 'How can I cancel an order before it ships?',
  },
  {
    category: 'Specialist',
    text: 'I would like to speak with a human agent',
  },
];

const TOKEN_REGEX = /(\bORD-\d+\b|\b[a-z0-9_]+\.md\b)/gi;

const renderFormattedText = (text) => {
  if (!text) return null;
  const parts = String(text).split(TOKEN_REGEX);
  return parts.map((part, idx) => {
    if (TOKEN_REGEX.test(part)) {
      TOKEN_REGEX.lastIndex = 0;
      return (
        <code
          key={idx}
          className="font-mono-code inline-block rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-1.5 py-0.5 text-[0.8125em] text-[var(--ink-primary)] align-baseline"
        >
          {part}
        </code>
      );
    }
    TOKEN_REGEX.lastIndex = 0;
    return <span key={idx}>{part}</span>;
  });
};

const formatTimestamp = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatShortDate = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const getCachedUser = () => {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const ChatPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(getCachedUser);
  const [conversations, setConversations] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [sending, setSending] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ticketsOpen, setTicketsOpen] = useState(false);
  const [error, setError] = useState('');
  const messagesContainerRef = useRef(null);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    const initWorkspace = async () => {
      try {
        const [meData, listData] = await Promise.all([
          request('/api/auth/me').catch(() => null),
          request('/api/conversations'),
        ]);

        if (meData?.user) {
          setUser(meData.user);
          localStorage.setItem('user', JSON.stringify(meData.user));
        }

        const list = listData.conversations || [];
        if (list.length > 0) {
          setConversations(list);
          const detail = await request(`/api/conversations/${list[0]._id}`);
          setConversation(detail.conversation);
          setMessages(detail.messages || []);
        } else {
          const created = await request('/api/conversations', {
            method: 'POST',
            body: JSON.stringify({}),
          });
          setConversations([created]);
          setConversation(created);
          setMessages([]);
        }
      } catch (err) {
        if (err.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
          return;
        }
        setError(err.message || 'Failed to load conversation');
      } finally {
        setLoading(false);
      }
    };

    initWorkspace();
  }, [navigate]);

  const handleSelectConversation = async (convId) => {
    if (sending || switching || convId === conversation?._id) {
      setSidebarOpen(false);
      return;
    }
    setError('');
    setSwitching(true);
    setSidebarOpen(false);
    try {
      const detail = await request(`/api/conversations/${convId}`);
      setConversation(detail.conversation);
      setMessages(detail.messages || []);
    } catch (err) {
      if (err.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
        return;
      }
      setError(err.message || 'Failed to open conversation');
    } finally {
      setSwitching(false);
    }
  };

  const handleNewChat = async () => {
    if (sending || switching) return;
    setError('');
    setSidebarOpen(false);
    try {
      const created = await request('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setConversations((prev) => [created, ...prev]);
      setConversation(created);
      setMessages([]);
    } catch (err) {
      setError(err.message || 'Failed to create new conversation');
    }
  };

  const sendMessageText = async (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending || !conversation?._id) return;

    setError('');
    setInput('');
    setSending(true);

    const optimisticUserMsg = {
      _id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const data = await request(`/api/conversations/${conversation._id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: trimmed }),
      });

      setMessages((prev) => [
        ...prev.filter((m) => m._id !== optimisticUserMsg._id),
        data.userMessage,
        data.assistantMessage,
      ]);

      if (data.conversation) {
        setConversation(data.conversation);
        setConversations((prev) => {
          const rest = prev.filter((c) => c._id !== data.conversation._id);
          return [data.conversation, ...rest];
        });
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== optimisticUserMsg._id));
      setInput(trimmed);
      if (err.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
        return;
      }
      setError(err.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessageText(input);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const statusInfo = STATUS_META[conversation?.status] || STATUS_META.active;

  return (
    <div className="h-dvh flex flex-col md:grid md:grid-cols-[280px_1fr] md:grid-rows-[minmax(0,1fr)] bg-[var(--bg-canvas)] overflow-hidden">
      {/* Mobile drawer backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/35 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar: Conversations & Account */}
      <aside
        aria-label="Conversations"
        className={`fixed inset-y-0 left-0 z-30 w-72 md:w-auto md:static md:h-full min-h-0 overflow-hidden bg-[var(--bg-subtle)] border-r border-[var(--border-hairline)] flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          }`}
      >
        <div className="px-4 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-7 h-7 text-[var(--accent)]" />
            <div>
              <span className="block text-sm font-semibold text-[var(--ink-primary)] leading-tight">
                Customer Support
              </span>
              <span className="block text-[11px] text-[var(--ink-muted)]">Order &amp; Policy Desk</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close conversation list"
            className="md:hidden rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]"
          >
            ✕
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={handleNewChat}
            disabled={sending || loading || switching}
            className="w-full min-h-11 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span aria-hidden="true" className="text-base leading-none">+</span>
            <span>New conversation</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Recent Threads
          </p>
          {conversations.length === 0 && !loading ? (
            <p className="px-2 py-2 text-xs text-[var(--ink-muted)]">No conversations yet.</p>
          ) : (
            conversations.map((item) => {
              const isSelected = item._id === conversation?._id;
              const itemMeta = STATUS_META[item.status] || STATUS_META.active;
              return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => handleSelectConversation(item._id)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`w-full text-left rounded-lg px-3 py-2.5 transition-colors border cursor-pointer ${isSelected
                    ? 'bg-[var(--bg-surface)] border-[var(--border-hairline)] shadow-xs'
                    : 'border-transparent hover:bg-[var(--bg-surface)]/70'
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--ink-primary)] truncate">
                      {item.title || 'Support Chat'}
                    </span>
                    <span className="font-mono-code text-[11px] text-[var(--ink-muted)] shrink-0">
                      {formatShortDate(item.lastMessageAt || item.updatedAt || item.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                    <span className={`h-2 w-2 rounded-full ${itemMeta.dot}`} aria-hidden="true" />
                    <span className="truncate">{itemMeta.label}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Account Footer */}
        <div className="border-t border-[var(--border-hairline)] p-3.5 bg-[var(--bg-subtle)]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--ink-primary)] truncate">
                {user?.name || 'Customer'}
              </p>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                {user?.email || 'Signed in'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)] transition-colors cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Conversation Pane */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden bg-paper-canvas">
        <header className="shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversation list"
              className="md:hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)]"
            >
              Threads
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-lg sm:text-xl font-medium text-[var(--ink-primary)] truncate">
                  {conversation?.title || 'Support Conversation'}
                </h1>
                {conversation?.status && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusInfo.pill}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} aria-hidden="true" />
                    {statusInfo.label}
                  </span>
                )}
              </div>
              {conversation?._id && (
                <p className="font-mono-code text-[11px] text-[var(--ink-muted)] mt-0.5">
                  Thread #{conversation._id.slice(-6).toUpperCase()}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOrdersOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => setTicketsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              Tickets
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              disabled={sending || loading || switching}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              + New chat
            </button>
          </div>
        </header>

        {conversation?.status === 'escalated' && (
          <div
            role="status"
            className="shrink-0 bg-[var(--status-escalated-bg)] border-b border-[var(--status-escalated-border)] px-4 sm:px-6 py-3 text-sm text-[var(--status-escalated-ink)]"
          >
            <div className="max-w-3xl mx-auto flex items-start gap-2.5">
              <span className="font-semibold shrink-0">Escalated to human support:</span>
              <span>
                {conversation.summary
                  ? conversation.summary
                  : 'A support specialist will review this thread and follow up with you.'}
              </span>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="shrink-0 bg-[var(--status-danger-bg)] border-b border-[var(--status-danger-border)] px-4 sm:px-6 py-2.5 text-sm text-[var(--status-danger-ink)]"
          >
            <div className="max-w-3xl mx-auto">{error}</div>
          </div>
        )}

        {/* Messages Stream */}
        <main ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {loading || switching ? (
              <p className="text-sm text-[var(--ink-muted)] text-center py-12">
                Loading conversation...
              </p>
            ) : messages.length === 0 ? (
              <div className="py-8 sm:py-12">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                    Customer Support
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-medium text-[var(--ink-primary)] mt-1">
                    How can we help today?
                  </h2>
                  <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">
                    Ask about your order status, shipping timelines, returns, or request a human specialist at any time.
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt.text}
                      type="button"
                      disabled={sending}
                      onClick={() => sendMessageText(prompt.text)}
                      className="text-left rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="block font-mono-code text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                        {prompt.category}
                      </span>
                      <span className="mt-1 block text-sm font-medium text-[var(--ink-primary)]">
                        {prompt.text}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <article
                    key={msg._id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 mb-1 px-1">
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                        {isUser ? user?.name || 'You' : 'Customer Support'}
                      </span>
                      {msg.createdAt && (
                        <span className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                          {formatTimestamp(msg.createdAt)}
                        </span>
                      )}
                    </div>
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${isUser
                        ? 'bg-[var(--accent)] text-[#FFFEFB] rounded-tr-xs'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] rounded-tl-xs shadow-[0_1px_2px_rgba(28,27,24,0.03)]'
                        }`}
                    >
                      {isUser ? msg.content : renderFormattedText(msg.content)}
                    </div>
                  </article>
                );
              })
            )}

            {sending && (
              <div className="flex flex-col items-start" role="status" aria-live="polite">
                <span className="text-xs font-medium text-[var(--ink-secondary)] mb-1 px-1">
                  Customer Support
                </span>
                <div className="rounded-xl rounded-tl-xs border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--ink-secondary)] flex items-center gap-2.5">
                  <span className="inline-flex gap-1" aria-hidden="true">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-bounce" />
                  </span>
                  <span>Checking your orders and support docs...</span>
                </div>
              </div>
            )}

          </div>
        </main>

        {/* Composer Footer */}
        <footer className="shrink-0 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] px-4 sm:px-6 py-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessageText(input);
            }}
            className="max-w-3xl mx-auto"
          >
            <label htmlFor="chat-composer" className="visually-hidden">
              Message support
            </label>
            <div className="flex items-end gap-2.5 rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] p-2 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20">
              <textarea
                id="chat-composer"
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={sending || loading || switching}
                enterKeyHint="send"
                placeholder="Ask about your order, returns, or request a human..."
                className="composer-textarea flex-1 bg-transparent px-2 py-1.5 text-[var(--ink-primary)] placeholder:text-[#847E72] focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending || loading || switching || !input.trim()}
                className="min-h-10 shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-45 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Send
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--ink-muted)] flex items-center justify-between px-1">
              <span>Press Enter to send · Shift+Enter for new line</span>
              <span>Scoped strictly to your account</span>
            </p>
          </form>
        </footer>
      </div>

      <OrdersDrawer
        open={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        conversationId={conversation?._id || null}
        onOrderEscalated={(summary) => {
          setConversation((prev) =>
            prev ? { ...prev, status: 'escalated', summary } : prev
          );
          setConversations((prev) =>
            prev.map((c) =>
              c._id === conversation?._id ? { ...c, status: 'escalated', summary } : c
            )
          );
        }}
        onAskAboutOrder={(orderNumber) => {
          setInput(`Tell me the status and tracking details for ${orderNumber}`);
        }}
      />

      <TicketsDrawer
        open={ticketsOpen}
        onClose={() => setTicketsOpen(false)}
        conversationId={conversation?._id || null}
      />
    </div>
  );
};

export default ChatPage;
