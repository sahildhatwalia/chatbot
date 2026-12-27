import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  FileText,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';

export function MessageBubble({
  message,
  isStreaming = false,
  activeSource,
  onSelectSource,
  onFeedback,
  onRegenerate,
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures on non-HTTPS origins
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end animate-fade-in-up">
        <div className="max-w-[82%] rounded-2xl rounded-br-md bg-brand-50 px-4 py-3 text-[15px] leading-relaxed text-slate-900 border border-brand-100 dark:bg-brand-500/20 dark:border-brand-500/30 dark:text-slate-100">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 animate-fade-in-up">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-sm shadow-brand-600/20">
        <Sparkles className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3.5 text-[15px] leading-relaxed text-slate-800 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          {message.content ? (
            <div className="chat-markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
              {isStreaming && (
                <span className="ml-1 inline-block h-4 w-0.5 translate-y-0.5 bg-brand-600 animate-blink dark:bg-brand-400" />
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 py-0.5 text-sm text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-brand-600 dark:bg-brand-400" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-brand-600 dark:bg-brand-400" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-brand-600 dark:bg-brand-400" />
              </span>
              <span className="text-xs font-medium">Searching docs &amp; drafting answer...</span>
            </div>
          )}
        </div>

        {/* Source Citation Pills */}
        {message.sources && message.sources.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {message.sources.map((src, idx) => {
              const isSelected =
                activeSource &&
                activeSource.documentId === src.documentId &&
                activeSource.chunkIndex === src.chunkIndex;

              return (
                <button
                  key={`${src.documentId}-${src.chunkIndex}-${idx}`}
                  type="button"
                  onClick={() => onSelectSource?.(src)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    isSelected
                      ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/20 dark:text-brand-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-brand-500'
                  }`}
                >
                  <FileText className="h-3 w-3" />
                  <span>
                    {src.docName} · p.{src.page || 1}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Action row */}
        {!isStreaming && message.content && (
          <div className="flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 transition hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 transition hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            {onFeedback && message.id && !message.id.startsWith('temp-') && (
              <>
                <button
                  type="button"
                  onClick={() => onFeedback(message.id, message.feedback === 'up' ? null : 'up')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                    message.feedback === 'up'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Helpful"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>Helpful</span>
                </button>
                <button
                  type="button"
                  onClick={() => onFeedback(message.id, message.feedback === 'down' ? null : 'down')}
                  className={`rounded-lg p-1 transition ${
                    message.feedback === 'down'
                      ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400'
                      : 'hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Not helpful"
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

