import { AlertCircle, Clock } from 'lucide-react';
import type { VerificationStatus } from '../content/schemas';
import { clsx } from '../utils/clsx';

export function StatusBadge({
  statut,
  className,
}: {
  statut: VerificationStatus;
  className?: string;
}) {
  if (statut === 'ok') return null;

  if (statut === 'a_verifier') {
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border border-signal-yellow-dark bg-signal-yellow/25 text-[#5E4500] dark:text-signal-yellow',
          className
        )}
      >
        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
        À vérifier
      </span>
    );
  }

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold whitespace-nowrap shrink-0 border border-[#CBD5E1] dark:border-[#1F4B7A] bg-[#F0F4F8] dark:bg-[#0F345F] text-[var(--text-secondary)]',
        className
      )}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      À venir
    </span>
  );
}
