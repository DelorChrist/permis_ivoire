import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { clsx } from '../utils/clsx';

interface FeedbackBannerProps {
  kind: 'success' | 'error' | 'warning';
  title: string;
  description?: string;
  className?: string;
}

/**
 * Accessible feedback banner combining color + icon + clear text (never color alone).
 */
export function FeedbackBanner({ kind, title, description, className }: FeedbackBannerProps) {
  const styles = {
    success:
      'bg-signal-green/10 border-signal-green text-signal-green dark:bg-signal-green/20 dark:text-[#6EE7B7]',
    error:
      'bg-signal-red/10 border-signal-red text-signal-red dark:bg-signal-red/20 dark:text-[#FCA5A5]',
    warning:
      'bg-signal-yellow/20 border-signal-yellow-dark text-[#7A5900] dark:bg-signal-yellow/15 dark:text-signal-yellow',
  }[kind];

  const Icon =
    kind === 'success' ? CheckCircle2 : kind === 'error' ? XCircle : AlertTriangle;

  return (
    <div
      role="status"
      aria-live="polite"
      className={clsx('flex items-start gap-3 rounded-xl border-2 p-3.5', styles, className)}
    >
      <Icon className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-sm leading-snug">{title}</p>
        {description && (
          <p className="text-sm mt-1 text-[var(--text-primary)] leading-relaxed">{description}</p>
        )}
      </div>
    </div>
  );
}
