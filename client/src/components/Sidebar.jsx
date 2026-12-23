import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Check,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Logo } from './Logo.jsx';

function groupSessions(sessions) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  const groups = { Today: [], Yesterday: [], Earlier: [] };

  for (const s of sessions) {
    const ts = new Date(s.lastMessageAt || s.updatedAt || s.createdAt).getTime();
    if (ts >= startOfToday) groups.Today.push(s);
    else if (ts >= startOfYesterday) groups.Yesterday.push(s);
    else groups.Earlier.push(s);
  }

  return Object.entries(groups).filter(([, items]) => items.length > 0);
}

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'U';
}

export function Sidebar({
  user,
  sessions = [],
  activeSessionId,
  searchQuery,
  onSearchChange,
  onNewChat,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onLogout,
  isOpen,
  onClose,
}) {
  const location = useLocation();
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');

  const grouped = useMemo(() => groupSessions(sessions), [sessions]);

  const startEdit = (e, session) => {
    e.stopPropagation();
    setEditingId(session.id);
    setDraftTitle(session.title);
  };

  const commitEdit = async (e, id) => {
    e.stopPropagation();
    const trimmed = draftTitle.trim();
    if (trimmed && onRenameSession) {
      await onRenameSession(id, trimmed);
    }
    setEditingId(null);
  };

  const content = (
    <aside className="flex h-full w-64 flex-col border-r border-slate-200 bg-slate-100/90 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <Link to="/chat" onClick={onClose}>
          <Logo showTag />
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 md:hidden dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="px-3 pb-3 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onNewChat?.();
            onClose?.();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm shadow-brand-600/20 transition hover:bg-brand-700 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>

        {onSearchChange && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chats"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            />
          </div>
        )}
      </div>

      {/* Navigation / Session list */}
      <div className="flex-1 overflow-y-auto px-3 py-1 space-y-4">
        {location.pathname.startsWith('/knowledge') ? (
          <div className="space-y-1">
            <Link
              to="/chat"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <MessageSquare className="h-4 w-4" />
              Back to Chats
            </Link>
            <div className="flex items-center gap-2.5 rounded-xl bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
              <BookOpen className="h-4 w-4" />
              Knowledge Base
            </div>
          </div>
        ) : grouped.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
            {searchQuery ? 'No matching chats found.' : 'Start a conversation to see your history here.'}
          </div>
        ) : (
          grouped.map(([label, items]) => (
            <div key={label}>
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {label}
              </p>
              <div className="space-y-0.5">
                {items.map((session) => {
                  const isActive = session.id === activeSessionId;
                  const isEditing = editingId === session.id;

                  return (
                    <div
                      key={session.id}
                      onClick={() => {
                        if (!isEditing) {
                          onSelectSession?.(session.id);
                          onClose?.();
                        }
                      }}
                      className={`group flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-sm transition ${
                        isActive
                          ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                          : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex w-full items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            autoFocus
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit(e, session.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="w-full rounded-lg border border-brand-400 bg-white px-2 py-0.5 text-xs text-slate-900 focus:outline-none dark:bg-slate-800 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={(e) => commitEdit(e, session.id)}
                            className="rounded p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="truncate pr-2">{session.title}</span>
                          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={(e) => startEdit(e, session)}
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                              title="Rename chat"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteSession?.(session.id);
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-red-600 dark:hover:bg-slate-700 dark:hover:text-red-400"
                              title="Delete chat"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bottom links + user profile */}
      <div className="border-t border-slate-200 p-3 space-y-1 dark:border-slate-800">
        <Link
          to="/knowledge"
          onClick={onClose}
          className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition ${
            location.pathname.startsWith('/knowledge')
              ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
              : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Knowledge Base
        </Link>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-slate-600 transition hover:bg-slate-200/60 hover:text-red-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-red-400"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </button>

        {user && (
          <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-white/80 px-2.5 py-2 border border-slate-200/80 dark:border-slate-800 dark:bg-slate-800/70">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user.isDemo ? 'Demo Workspace' : user.email}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden md:block h-full shrink-0">{content}</div>
      {isOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={onClose}
          />
          <div className="relative z-50 h-full">{content}</div>
        </div>
      )}
    </>
  );
}

