import { CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';

export function Toasts() {
  const { toasts } = useWorkspace();
  return (
    <div className="pointer-events-none fixed top-16 left-1/2 z-[150] flex w-[calc(100vw-32px)] max-w-md -translate-x-1/2 flex-col items-center gap-2" data-aime-ignore aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="soft-in pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 text-[13px] font-medium text-[#1d1d1f] shadow-[0_12px_36px_rgba(0,0,0,0.14)] backdrop-blur-xl"
          role={t.type === 'error' ? 'alert' : 'status'}
        >
          {t.type === 'success' ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-500" /> : t.type === 'error' ? <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-500" /> : <Info size={17} className="mt-0.5 shrink-0 text-[#0071e3]" />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
