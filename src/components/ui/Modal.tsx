import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}

export function Modal({ open, onClose, title, subtitle, children, wide }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/25 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      data-aime-ignore
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`soft-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px] ${wide ? 'max-w-3xl' : 'max-w-lg'}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/5 px-6 py-5">
          <div>
            <h3 className="sf-title text-[21px] text-[#1d1d1f]">{title}</h3>
            {subtitle && <p className="mt-1 text-[13px] text-[#6e6e73]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-only flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] transition hover:bg-[#e8e8ed]"
            aria-label="Fermer la fenêtre"
          >
            <X size={18} />
          </button>
        </div>
        <div className="os-scroll overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export const fieldClass =
  'w-full rounded-xl border border-[#d2d2d7] bg-white px-3.5 py-2.5 text-[15px] text-[#1d1d1f] outline-none transition focus:border-[#0071e3] focus:ring-4 focus:ring-[#0071e3]/12';

export const labelClass = 'mb-1.5 block text-[13px] font-medium text-[#1d1d1f]';

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700" role="alert">{message}</p>;
}
