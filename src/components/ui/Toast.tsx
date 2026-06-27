import { useEffect, useState } from 'react';
import { X, Check, Info, AlertTriangle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  type: ToastType;
  title?: string;
  message: string;
  onClose?: () => void;
  isVisible?: boolean;
  duration?: number;
}

const CONFIG: Record<ToastType, { color: string; icon: React.ReactNode; title: string }> = {
  success: { color: 'var(--color-success)', icon: <Check className="h-4 w-4 text-white" strokeWidth={3} />, title: 'Succès' },
  error: { color: 'var(--color-danger)', icon: <X className="h-4 w-4 text-white" strokeWidth={3} />, title: 'Erreur' },
  warning: { color: 'var(--color-warning)', icon: <AlertTriangle className="h-4 w-4 text-white" strokeWidth={3} />, title: 'Attention' },
  info: { color: 'var(--color-info)', icon: <Info className="h-4 w-4 text-white" strokeWidth={3} />, title: 'Info' },
};

export function Toast({ type, title, message, onClose, isVisible = true, duration = 5000 }: ToastProps) {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!isVisible || !onClose) return;
    const t = setTimeout(() => {
      setClosing(true);
      setTimeout(onClose, 400);
    }, duration);
    return () => clearTimeout(t);
  }, [isVisible, duration, onClose, message]);

  if (!isVisible && !closing) return null;
  const c = CONFIG[type];

  return (
    <div
      className="relative w-full max-w-[320px] pt-3 pl-3 transition-all duration-500"
      style={
        closing
          ? { opacity: 0, transform: 'translateX(40px) scale(0.95)' }
          : { animation: 'toastIn 0.5s cubic-bezier(0.23,1,0.32,1)' }
      }
    >
      <button
        onClick={() => {
          setClosing(true);
          setTimeout(onClose ?? (() => {}), 400);
        }}
        className="absolute top-0 left-0 z-20 flex h-8 w-8 items-center justify-center rounded-xl shadow-lg transition-transform hover:scale-110"
        style={{ backgroundColor: c.color, border: '2px solid white' }}
        aria-label="Fermer"
      >
        {c.icon}
      </button>

      <div
        className="relative overflow-hidden rounded-[1.5rem] border backdrop-blur-2xl"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 88%, transparent)',
          borderColor: 'var(--border)',
          boxShadow: '0 12px 32px -8px rgba(16,24,40,0.18)',
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: 'url(/zellige_pattern.png)', backgroundSize: '120px', backgroundPosition: 'right bottom' }}
        />
        <div className="relative z-10 py-4 pr-10 pl-8">
          <h4 className="t-text mb-0.5 text-[13px] leading-none font-black tracking-tight">
            {title ?? c.title}
          </h4>
          <p className="t-text-2 text-[10px] leading-snug font-bold tracking-wider uppercase opacity-90">
            {message}
          </p>
        </div>
        <div className="absolute bottom-0 left-0 h-1 w-full" style={{ backgroundColor: 'var(--panel)' }}>
          <div
            className="h-full origin-left"
            style={{ backgroundColor: c.color, animation: `toastProgress ${duration}ms linear forwards` }}
          />
        </div>
      </div>
    </div>
  );
}

export default Toast;
