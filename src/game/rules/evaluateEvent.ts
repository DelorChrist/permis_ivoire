import type { ScenarioEvent } from '../../content/schemas';

export interface TelemetrySnapshot {
  speedKmh: number;
  minSpeedInWindow: number;
  maxSpeedInWindow: number;
  lane: 'gauche' | 'droite';
  stoppedInWindow: boolean;
  blinker: 'none' | 'gauche' | 'droite';
}

export interface EventEvaluationResult {
  passed: boolean;
  message: string;
  leconId: string;
  signId?: string | null;
}

/**
 * Pure evaluator for driving simulation events (testable without Phaser).
 */
export function evaluateEvent(
  event: ScenarioEvent,
  telemetry: TelemetrySnapshot
): EventEvaluationResult {
  let passed = false;

  switch (event.action_attendue) {
    case 'ralentir':
      passed =
        event.vitesse_max !== undefined
          ? telemetry.minSpeedInWindow <= event.vitesse_max
          : telemetry.minSpeedInWindow <= 40;
      break;
    case 'vitesse_max':
      passed =
        event.vitesse_max !== undefined
          ? telemetry.maxSpeedInWindow <= event.vitesse_max + 2
          : true;
      break;
    case 'vitesse_min':
      passed =
        event.vitesse_min !== undefined
          ? telemetry.speedKmh >= event.vitesse_min - 2
          : true;
      break;
    case 'arreter':
    case 'ceder':
      passed = telemetry.stoppedInWindow || telemetry.minSpeedInWindow <= 2;
      break;
    case 'voie_g':
      passed = telemetry.lane === 'gauche';
      break;
    case 'voie_d':
    case 'ne_pas_depasser':
      passed = telemetry.lane === 'droite';
      break;
    case 'clignotant_g':
      passed = telemetry.blinker === 'gauche';
      break;
    case 'clignotant_d':
      passed = telemetry.blinker === 'droite';
      break;
    case 'passer':
      passed = !telemetry.stoppedInWindow;
      break;
    case 'ordre_passage':
      // Evaluated separately via evaluatePriorityOrder
      passed = true;
      break;
  }

  return {
    passed,
    message: passed ? event.msg_ok : event.msg_erreur,
    leconId: event.lecon_id,
    signId: event.sign_id,
  };
}
