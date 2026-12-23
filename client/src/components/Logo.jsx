import { Sparkles } from 'lucide-react';

export function Logo({ size = 'md', showTag = false }) {
  const iconSize = size === 'sm' ? 'h-8 w-8 rounded-xl' : 'h-9 w-9 rounded-xl';
  const textSize = size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} flex items-center justify-center bg-brand-600 text-white shadow-sm shadow-brand-600/25`}
      >
        <Sparkles className="h-5 w-5" />
      </div>
      <div className="flex items-center gap-2">
        <span className={`${textSize} font-semibold tracking-tight text-slate-900 dark:text-white`}>
          Supportly
        </span>
        {showTag && (
          <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
            AI
          </span>
        )}
      </div>
    </div>
  );
}
