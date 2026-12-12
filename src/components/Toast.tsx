import { useEffect, useState } from 'react';

export type ToastTone = 'info' | 'success' | 'error';
interface ToastMsg { id: number; text: string; tone: ToastTone; }

let pushFn: ((text: string, tone?: ToastTone) => void) | null = null;
export function toast(text: string, tone: ToastTone = 'info') {
  pushFn?.(text, tone);
}

export function ToastHost() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  useEffect(() => {
    pushFn = (text, tone = 'info') => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev, { id, text, tone }]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 2600);
    };
    return () => { pushFn = null; };
  }, []);
  return (
    <div className="toast-wrap" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.tone === 'error' ? 'error' : t.tone === 'success' ? 'success' : ''}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
