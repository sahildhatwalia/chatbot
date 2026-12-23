import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Eye,
  FileText,
  Loader2,
  Menu,
  Moon,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { api } from '../services/api.js';
import { Sidebar } from '../components/Sidebar.jsx';

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }) {
  if (status === 'ready') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Ready
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300">
        <AlertCircle className="h-3.5 w-3.5" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      {status === 'chunking' ? 'Chunking...' : 'Embedding...'}
    </span>
  );
}

export function KnowledgeBasePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [documents, setDocuments] = useState([]);
  const [pinecone, setPinecone] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const fileInputRef = useRef(null);

  const loadDocuments = useCallback(async () => {
    try {
      const res = await api.getDocuments();
      setDocuments(res.documents || []);
      setPinecone(res.pinecone || null);
    } catch (err) {
      setErrorBanner(err.message);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Poll while any document is still indexing
  useEffect(() => {
    const hasPending = documents.some(
      (d) => d.status === 'chunking' || d.status === 'embedding'
    );
    if (!hasPending) return undefined;

    const timer = setInterval(loadDocuments, 2000);
    return () => clearInterval(timer);
  }, [documents, loadDocuments]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setErrorBanner('');
    setUploading(true);
    try {
      for (const file of files) {
        const res = await api.uploadDocument(file);
        setDocuments((prev) => [res.document, ...prev]);
      }
    } catch (err) {
      setErrorBanner(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSemanticSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setErrorBanner('');
    setSearching(true);
    try {
      const res = await api.searchDocuments(searchQuery.trim());
      setSearchResults(res.results || []);
    } catch (err) {
      setErrorBanner(err.message || 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      if (previewDoc?.id === id) setPreviewDoc(null);
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <Sidebar
        user={user}
        onNewChat={() => navigate('/chat')}
        onLogout={logout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white/80 px-4 sm:px-6 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Knowledge Base
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {pinecone && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                  pinecone.connected
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    pinecone.connected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {pinecone.connected
                  ? `Pinecone Index · Connected`
                  : 'Pinecone · Setup Needed'}
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Knowledge Base
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Upload docs so Supportly can answer with verified sources.
            </p>
          </div>

          {errorBanner && (
            <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <span>{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner('')} className="underline">
                Dismiss
              </button>
            </div>
          )}

          {/* Drag-and-drop Upload Card */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragging
                ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <CloudUpload className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Drop PDF, Markdown, or TXT files here
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Automatically chunked, embedded &amp; indexed into Pinecone
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.md,.txt"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />

            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {uploading ? 'Uploading...' : 'Browse files'}
            </button>
          </div>

          {/* Semantic Search Tester */}
          <form onSubmit={handleSemanticSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Test semantic search across your indexed docs..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {searching ? 'Searching...' : 'Search'}
            </button>
          </form>

          {/* Semantic Search Results */}
          {searchResults !== null && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Semantic Search Matches ({searchResults.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setSearchResults(null)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  Clear
                </button>
              </div>
              {searchResults.length === 0 ? (
                <p className="text-xs text-slate-500">No matching chunks found above threshold.</p>
              ) : (
                <div className="space-y-2.5">
                  {searchResults.map((r, i) => (
                    <div
                      key={`${r.id}-${i}`}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                    >
                      <div className="mb-1.5 flex items-center justify-between font-medium text-slate-700 dark:text-slate-200">
                        <span>
                          {r.docName} · Page {r.page}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          {Math.round(r.score * 100)}% match
                        </span>
                      </div>
                      <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                        {r.snippet}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Indexed Documents List */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Indexed Documents
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {documents.length} {documents.length === 1 ? 'document' : 'documents'} total
                </p>
              </div>
            </div>

            {documents.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No documents uploaded yet. Drop a PDF, Markdown, or TXT file above to get started.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {doc.filename}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {formatBytes(doc.sizeBytes)} · {doc.chunkCount || 0} chunks
                          {doc.errorMessage ? ` · ${doc.errorMessage}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <StatusBadge status={doc.status} />
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        title="Preview chunks"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        title="Delete document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Chunk Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[80vh] w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Chunk Preview — {previewDoc.filename}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {previewDoc.previewChunks?.length ? (
                previewDoc.previewChunks.map((c) => (
                  <div
                    key={c.chunkIndex}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200"
                  >
                    <p className="mb-1 font-semibold text-brand-600 dark:text-brand-400">
                      Chunk #{c.chunkIndex + 1} · Page {c.page}
                    </p>
                    <p>{c.text}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No preview chunks available yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

