import { describe, it, expect } from 'vitest';
import { evaluateEvent } from '../src/game/rules/evaluateEvent';
import { evaluatePriorityOrder } from '../src/game/rules/priorityOrder';
import type { ScenarioEvent } from '../src/content/schemas';

const baseEvent: ScenarioEvent = {
  id: 'ev-test',
  type: 'panneau',
  declencheur_m: 150,
  fenetre_m: 100,
  action_attendue: 'ralentir',
  vitesse_max: 45,
  msg_ok: 'Bien',
  msg_erreur: 'Trop vite',
  lecon_id: 'lecon-danger-permanent',
};

describe('Règles pures de la simulation', () => {
  it('valide un ralentissement avant un panneau de danger', () => {
    const ok = evaluateEvent(baseEvent, {
      speedKmh: 40,
      minSpeedInWindow: 38,
      maxSpeedInWindow: 50,
      lane: 'droite',
      stoppedInWindow: false,
      blinker: 'none',
    });
    expect(ok.passed).toBe(true);

    const fail = evaluateEvent(baseEvent, {
      speedKmh: 65,
      minSpeedInWindow: 60,
      maxSpeedInWindow: 70,
      lane: 'droite',
      stoppedInWindow: false,
      blinker: 'none',
    });
    expect(fail.passed).toBe(false);
  });

  it('exige un arrêt complet pour un événement arreter (STOP / feu rouge)', () => {
    const stopEv: ScenarioEvent = { ...baseEvent, action_attendue: 'arreter', vitesse_max: 2 };
    expect(
      evaluateEvent(stopEv, {
        speedKmh: 10,
        minSpeedInWindow: 0,
        maxSpeedInWindow: 40,
        lane: 'droite',
        stoppedInWindow: true,
        blinker: 'none',
      }).passed
    ).toBe(true);
    expect(
      evaluateEvent(stopEv, {
        speedKmh: 20,
        minSpeedInWindow: 15,
        maxSpeedInWindow: 40,
        lane: 'droite',
        stoppedInWindow: false,
        blinker: 'none',
      }).passed
    ).toBe(false);
  });

  it('vérifie exactement l’ordre de passage des voitures', () => {
    expect(evaluatePriorityOrder(['bleue', 'jaune', 'rouge'], ['bleue', 'jaune', 'rouge']).passed).toBe(true);
    expect(evaluatePriorityOrder(['bleue', 'jaune', 'rouge'], ['jaune', 'bleue', 'rouge']).passed).toBe(false);
  });
});
