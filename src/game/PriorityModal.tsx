import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ScenarioEvent } from '../content/schemas';
import { evaluatePriorityOrder } from './rules/priorityOrder';
import { clsx } from '../utils/clsx';

interface PriorityModalProps {
  event: ScenarioEvent;
  onResolve: (passed: boolean, message: string) => void;
}

const CAR_STYLES: Record<string, { bg: string; text: string; name: string }> = {
  bleue: { bg: 'bg-[#0055A4]', text: 'text-white', name: 'Bleue' },
  jaune: { bg: 'bg-[#FFC72C]', text: 'text-[#1C1F22]', name: 'Jaune' },
  rouge: { bg: 'bg-[#C8102E]', text: 'text-white', name: 'Rouge' },
  verte: { bg: 'bg-[#008A52]', text: 'text-white', name: 'Verte' },
};

const POS_CLASSES: Record<string, string> = {
  nord: 'top-3 left-1/2 -translate-x-1/2',
  sud: 'bottom-3 left-1/2 -translate-x-1/2',
  ouest: 'left-3 top-1/2 -translate-y-1/2',
  est: 'right-3 top-1/2 -translate-y-1/2',
};

export function PriorityModal({ event, onResolve }: PriorityModalProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const cars = event.voitures ?? [];
  const expected = event.ordre_attendu ?? [];

  const toggleCar = (color: string) => {
    if (selected.includes(color)) return;
    const next = [...selected, color];
    setSelected(next);
    if (next.length === expected.length) {
      const res = evaluatePriorityOrder(expected, next);
      onResolve(res.passed, res.passed ? event.msg_ok : event.msg_erreur);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ordre de passage au carrefour"
    >
      <div className="w-full max-w-md plaque p-5 space-y-4">
        <div className="space-y-1 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-signal-blue dark:text-signal-yellow">
            Schéma de priorité
          </p>
          <h2 className="font-display font-extrabold text-2xl">
            Touche les voitures dans l&apos;ordre de passage
          </h2>
        </div>

        {/* Schéma du carrefour */}
        <div className="relative h-64 rounded-xl bg-[#5A7D4C] overflow-hidden border-2 border-bitume">
          {/* Routes */}
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-24 bg-[#262A2F]" />
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-24 bg-[#262A2F]" />

          {cars.map((car) => {
            const style = CAR_STYLES[car.couleur];
            const orderIdx = selected.indexOf(car.couleur);
            return (
              <button
                key={car.couleur}
                type="button"
                onClick={() => toggleCar(car.couleur)}
                className={clsx(
                  'absolute min-w-[74px] min-h-[54px] px-2 py-1.5 rounded-xl border-2 border-white font-bold text-xs shadow-lg transition-transform cursor-pointer',
                  style.bg,
                  style.text,
                  POS_CLASSES[car.depart],
                  orderIdx >= 0 ? 'opacity-65 scale-95' : 'hover:scale-105'
                )}
              >
                <span className="block">{style.name}</span>
                {car.signal && (
                  <span className="block text-[9px] opacity-90">{car.signal}</span>
                )}
                {orderIdx >= 0 && (
                  <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-white text-bitume font-extrabold text-[11px]">
                    {orderIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-bold">
            Choix :{' '}
            {selected.length === 0
              ? 'aucun'
              : selected.map((c) => CAR_STYLES[c]?.name ?? c).join(' → ')}
          </span>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-lg border border-marquage-border dark:border-bitume-line text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Effacer
          </button>
        </div>
      </div>
    </div>
  );
}
