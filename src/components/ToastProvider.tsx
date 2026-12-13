import React, { createContext, useCallback, useContext, useState } from 'react';
import { Check, Info, AlertTriangle } from 'lucide-react';

export type ToastTone = 'info' | 'success' | 'warn';

interface ToastItem {
  id: number;
  title: string;
  detail?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (title: string, detail?: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
});

export const useToast = () => useContext(ToastContext);

let nextId = 1;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((title: string, detail?: string, tone: ToastTone = 'info') => {
    const id = nextId++;
    setToasts((prev) => [...prev.slice(-3), { id, title, detail, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2800);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-5 end-5 z-[80] flex flex-col gap-2.5 max-w-xs w-full pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="animate-toast-in pointer-events-auto sq-glass-strong rounded-2xl px-4 py-3 text-xs flex items-start gap-3"
          >
            <span
              className={`mt-0.5 w-5 h-5 rounded-lg flex items-center justify-center shrink-0 ${
                toast.tone === 'warn'
                  ? 'bg-amber-500/15 text-amber-500'
                  : toast.tone === 'success'
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA]'
              }`}
            >
              {toast.tone === 'warn' ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : toast.tone === 'success' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Info className="w-3.5 h-3.5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-[#0B1326] dark:text-white">{toast.title}</div>
              {toast.detail && (
                <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-snug truncate">{toast.detail}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
