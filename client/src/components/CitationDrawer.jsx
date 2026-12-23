import { FileText, X } from 'lucide-react';

export function CitationDrawer({ source, onClose }) {
  if (!source) return null;

  const matchPercent = Math.min(99, Math.max(50, Math.round((source.score || 0.85) * 100)));

  return (
    <aside className="fixed inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-xl lg:static lg:w-80 lg:shadow-none dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand-600" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Cited Source</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Close citation drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            <FileText className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
            <span className="truncate">
              {source.docName} · Page {source.page || 1}
            </span>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            {matchPercent}% match
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 border-l-4 border-l-brand-600 bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-700 dark:border-l-brand-500 dark:bg-slate-800/70 dark:text-slate-200">
          “{source.snippet}”
        </div>

        <p className="text-xs text-slate-400 dark:text-slate-500">
          Retrieved from Pinecone semantic index (Chunk #{(source.chunkIndex ?? 0) + 1}).
        </p>
      </div>
    </aside>
  );
}

