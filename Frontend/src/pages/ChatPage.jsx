import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request } from '../api';

const ChatPage = () => {
  const navigate = useNavigate();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    const initConversation = async () => {
      try {
        const listData = await request('/api/conversations');
        if (listData.conversations && listData.conversations.length > 0) {
          const latest = listData.conversations[0];
          const detail = await request(`/api/conversations/${latest._id}`);
          setConversation(detail.conversation);
          setMessages(detail.messages || []);
        } else {
          const created = await request('/api/conversations', {
            method: 'POST',
            body: JSON.stringify({}),
          });
          setConversation(created);
          setMessages([]);
        }
      } catch (err) {
        if (err.status === 401) {
          localStorage.removeItem('token');
          navigate('/login');
          return;
        }
        setError(err.message || 'Failed to load conversation');
      } finally {
        setLoading(false);
      }
    };

    initConversation();
  }, [navigate]);

  const handleNewChat = async () => {
    if (sending) return;
    setError('');
    try {
      const created = await request('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setConversation(created);
      setMessages([]);
    } catch (err) {
      setError(err.message || 'Failed to create new chat');
    }
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || sending || !conversation?._id) return;

    setError('');
    setInput('');
    setSending(true);

    const optimisticUserMsg = {
      _id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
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
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== optimisticUserMsg._id));
      setInput(trimmed);
      if (err.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
        return;
      }
      setError(err.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Support Chat</h1>
          {conversation?.status && (
            <span className="text-xs text-gray-500">Status: {conversation.status}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNewChat}
            disabled={sending || loading}
            className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            New chat
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
          >
            Logout
          </button>
        </div>
      </header>

      {conversation?.status === 'escalated' && (
        <div className="bg-yellow-50 border-b border-yellow-300 px-4 py-2.5 text-sm text-yellow-900">
          <strong>Escalated:</strong> This conversation has been escalated to a human support agent.
        </div>
      )}

      {error && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <main className="flex-1 overflow-y-auto p-4 space-y-3 max-w-3xl w-full mx-auto">
        {loading ? (
          <p className="text-sm text-gray-500 text-center mt-8">Loading conversation...</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-gray-500 text-center mt-8">
            Ask a question about your orders or our support policies.
          </p>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg._id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] rounded-lg px-4 py-2.5 text-sm whitespace-pre-wrap ${
                    isUser
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-gray-900 border border-gray-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-lg px-4 py-2.5 text-sm bg-white text-gray-500 border border-gray-200 italic">
              Support agent is typing...
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      <footer className="bg-white border-t border-gray-200 p-4">
        <div className="max-w-3xl mx-auto flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending || loading}
            placeholder="Type your message and press Enter..."
            className="flex-1 rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={sending || loading || !input.trim()}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </footer>
    </div>
  );
};

export default ChatPage;

