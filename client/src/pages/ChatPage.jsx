import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowUp,
  BookOpen,
  Menu,
  Moon,
  Sparkles,
  Square,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { api, streamChatMessage } from '../services/api.js';
import { Sidebar } from '../components/Sidebar.jsx';
import { MessageBubble } from '../components/MessageBubble.jsx';
import { CitationDrawer } from '../components/CitationDrawer.jsx';

const STARTER_PROMPTS = [
  'How do I request a refund after 14 days?',
  'Where can I download my past invoices?',
  'What are the shipping timeframes for international orders?',
  'What are the API rate limits for each plan?',
];

export function ChatPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [sessions, setSessions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [activeSessionTitle, setActiveSessionTitle] = useState('New conversation');
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeSource, setActiveSource] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const abortRef = useRef(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  const loadSessions = useCallback(async (q = '') => {
    try {
      const res = await api.getSessions(q);
      setSessions(res.sessions || []);
    } catch (err) {
      setErrorBanner(err.message);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSessions(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, loadSessions]);

  useEffect(() => {
    if (!sessionId) {
      setMessages([]);
      setActiveSessionTitle('New conversation');
      setActiveSource(null);
      return;
    }

    let cancelled = false;
    api
      .getSessionMessages(sessionId)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.messages || []);
        setActiveSessionTitle(res.session?.title || 'Conversation');
        setActiveSource(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorBanner(err.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleNewChat = () => {
    if (isStreaming && abortRef.current) {
      abortRef.current.abort();
    }
    setActiveSource(null);
    setErrorBanner('');
    navigate('/chat');
  };

  const handleRenameSession = async (id, title) => {
    try {
      const res = await api.renameSession(id, title);
      setSessions((prev) => prev.map((s) => (s.id === id ? res.session : s)));
      if (id === sessionId) setActiveSessionTitle(res.session.title);
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await api.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (id === sessionId) {
        navigate('/chat');
      }
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const sendPrompt = async (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    setErrorBanner('');
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    let targetSessionId = sessionId;
    if (!targetSessionId) {
      try {
        const created = await api.createSession('New conversation');
        targetSessionId = created.session.id;
        setSessions((prev) => [created.session, ...prev]);
        navigate(`/chat/${targetSessionId}`, { replace: true });
      } catch (err) {
        setErrorBanner(err.message);
        return;
      }
    }

    const tempUserId = `temp-user-${Date.now()}`;
    const tempAssistantId = `temp-ai-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: 'user', content: trimmed, sources: [] },
      { id: tempAssistantId, role: 'assistant', content: '', sources: [] },
    ]);

    setIsStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChatMessage({
        sessionId: targetSessionId,
        content: trimmed,
        signal: controller.signal,
        onMeta: ({ userMessage, sessionTitle }) => {
          setActiveSessionTitle(sessionTitle);
          setMessages((prev) =>
            prev.map((m) => (m.id === tempUserId ? userMessage : m))
          );
          loadSessions(searchQuery);
        },
        onSources: (sources) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? { ...m, sources } : m))
          );
        },
        onToken: (text) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: m.content + text } : m
            )
          );
        },
        onDone: ({ message, sessionTitle }) => {
          setActiveSessionTitle(sessionTitle);
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? message : m))
          );
          loadSessions(searchQuery);
        },
        onError: (msg) => {
          setErrorBanner(msg);
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId || m.content));
        },
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        setErrorBanner(err.message || 'Unable to stream response.');
        setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId || m.content));
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleFeedback = async (messageId, feedback) => {
    try {
      const res = await api.setFeedback(messageId, feedback);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? res.message : m)));
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      sendPrompt(lastUser.content);
    }
  };

  const handleComposerChange = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt(input);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <Sidebar
        user={user}
        sessions={sessions}
        activeSessionId={sessionId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={handleNewChat}
        onSelectSession={(id) => navigate(`/chat/${id}`)}
        onRenameSession={handleRenameSession}
        onDeleteSession={handleDeleteSession}
        onLogout={logout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Center Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white/80 px-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {activeSessionTitle}
            </h1>
            <span className="hidden sm:inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              AI Assistant
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/knowledge"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <BookOpen className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              <span className="hidden sm:inline">Knowledge Base</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {errorBanner && (
          <div className="mx-auto mt-3 w-full max-w-3xl px-4">
            <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner('')}
                className="ml-3 underline hover:no-underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Messages Feed */}
        <main className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-md shadow-brand-600/20">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                  How can Supportly help today?
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Ask a question about your uploaded docs and get a fast, source-cited answer streamed in real time.
                </p>

                <div className="mt-7 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendPrompt(prompt)}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 text-left text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-500/50 dark:hover:bg-brand-500/10"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <MessageBubble
                  key={msg.id || idx}
                  message={msg}
                  isStreaming={isStreaming && idx === messages.length - 1 && msg.role === 'assistant'}
                  activeSource={activeSource}
                  onSelectSource={setActiveSource}
                  onFeedback={handleFeedback}
                  onRegenerate={
                    idx === messages.length - 1 && msg.role === 'assistant' && !isStreaming
                      ? handleRegenerate
                      : undefined
                  }
                />
              ))
            )}
            <div ref={bottomRef} />
          </div>
        </main>

        {/* Bottom Composer */}
        <footer className="shrink-0 px-4 pb-4 pt-2">
          <div className="mx-auto max-w-3xl">
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/15 dark:border-slate-800 dark:bg-slate-900">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={handleComposerChange}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything about our docs..."
                className="max-h-40 flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-white transition hover:bg-slate-900 dark:bg-slate-700"
                  title="Stop generating"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!input.trim()}
                  onClick={() => sendPrompt(input)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
                  title="Send message"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
              Enter to send · Shift+Enter for new line
            </p>
          </div>
        </footer>
      </div>

      {/* Right Slide-Over Citation Drawer */}
      <CitationDrawer source={activeSource} onClose={() => setActiveSource(null)} />
    </div>
  );
}

