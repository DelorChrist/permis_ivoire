import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import type { Scenario, ScenarioEvent, Sign } from '../content/schemas';
import { evaluateEvent, type TelemetrySnapshot } from './rules/evaluateEvent';

export interface DriveControlsRef {
  accel: boolean;
  brake: boolean;
  targetLane: 'gauche' | 'droite';
  blinker: 'none' | 'gauche' | 'droite';
  paused: boolean;
}

export interface HudSnapshot {
  speedKmh: number;
  distanceM: number;
  totalM: number;
  lane: 'gauche' | 'droite';
  blinker: 'none' | 'gauche' | 'droite';
  activeEvent: ScenarioEvent | null;
  upcomingDistanceM: number | null;
}

interface PhaserHostProps {
  scenario: Scenario;
  signsById: Map<string, Sign>;
  controlsRef: React.MutableRefObject<DriveControlsRef>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onEventResult: (res: {
    event: ScenarioEvent;
    passed: boolean;
    message: string;
  }) => void;
  onPriorityTrigger: (event: ScenarioEvent) => void;
  onComplete: () => void;
  priorityPauseRef: React.MutableRefObject<boolean>;
}

const PX_PER_METER = 10;

export function PhaserHost({
  scenario,
  signsById,
  controlsRef,
  onHudUpdate,
  onEventResult,
  onPriorityTrigger,
  onComplete,
  priorityPauseRef,
}: PhaserHostProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    let destroyed = false;

    const envBg: Record<Scenario['environnement'], number> = {
      zone30: 0x6b8f5e,
      ville: 0x5c646b,
      grande_circulation: 0x4f565c,
      virages: 0x5a7d4c,
      autoroute: 0x4d734b,
      passage_niveau: 0x6d7452,
      carrefour: 0x5d6870,
      travaux: 0x7d7258,
      stationnement: 0x636b70,
    };

    class DriveScene extends Phaser.Scene {
      private distanceM = 0;
      private speedKmh = 35;
      private carXRatio = 0.62; // droite
      private roadScroll = 0;
      private evaluated = new Set<string>();
      private activeWindows = new Map<
        string,
        { minSpeed: number; maxSpeed: number; stopped: boolean }
      >();
      private triggeredPriority = new Set<string>();
      private g!: Phaser.GameObjects.Graphics;
      private carG!: Phaser.GameObjects.Graphics;
      private labels: Phaser.GameObjects.Text[] = [];
      private lastHudPush = 0;
      private finished = false;

      constructor() {
        super({ key: 'DriveScene' });
      }

      create() {
        this.g = this.add.graphics();
        this.carG = this.add.graphics();
      }

      update(_time: number, deltaMs: number) {
        if (destroyed || this.finished) return;
        const w = this.scale.width;
        const h = this.scale.height;

        const ctrl = controlsRef.current;
        const isPaused = ctrl.paused || priorityPauseRef.current;

        if (!isPaused) {
          const dt = Math.min(deltaMs / 1000, 0.05);

          // Physique fluide
          if (ctrl.accel) {
            this.speedKmh = Math.min(90, this.speedKmh + 34 * dt);
          } else if (ctrl.brake) {
            this.speedKmh = Math.max(0, this.speedKmh - 56 * dt);
          } else {
            // légère croisière vers 38 km/h si aucune pédale
            if (this.speedKmh > 40) this.speedKmh -= 10 * dt;
            else if (this.speedKmh < 30 && this.speedKmh > 1) this.speedKmh += 6 * dt;
          }

          const mps = (this.speedKmh * 1000) / 3600;
          this.distanceM += mps * dt;
          this.roadScroll += mps * dt * PX_PER_METER;

          // Déplacement latéral fluide
          const targetRatio = ctrl.targetLane === 'gauche' ? 0.38 : 0.62;
          this.carXRatio += (targetRatio - this.carXRatio) * Math.min(1, dt * 8);

          // Suivi des événements
          for (const ev of scenario.evenements) {
            const startM = ev.declencheur_m - ev.fenetre_m;
            const endM = ev.declencheur_m + 18;

            if (ev.type === 'priorite') {
              if (
                !this.triggeredPriority.has(ev.id) &&
                this.distanceM >= ev.declencheur_m - 12
              ) {
                this.triggeredPriority.add(ev.id);
                priorityPauseRef.current = true;
                onPriorityTrigger(ev);
              }
              continue;
            }

            if (this.distanceM >= startM && this.distanceM <= endM && !this.evaluated.has(ev.id)) {
              const win = this.activeWindows.get(ev.id) ?? {
                minSpeed: this.speedKmh,
                maxSpeed: this.speedKmh,
                stopped: false,
              };
              win.minSpeed = Math.min(win.minSpeed, this.speedKmh);
              win.maxSpeed = Math.max(win.maxSpeed, this.speedKmh);
              if (this.speedKmh <= 2.5) win.stopped = true;
              this.activeWindows.set(ev.id, win);
            }

            if (this.distanceM > endM && !this.evaluated.has(ev.id)) {
              this.evaluated.add(ev.id);
              const win = this.activeWindows.get(ev.id) ?? {
                minSpeed: this.speedKmh,
                maxSpeed: this.speedKmh,
                stopped: false,
              };
              const snap: TelemetrySnapshot = {
                speedKmh: this.speedKmh,
                minSpeedInWindow: win.minSpeed,
                maxSpeedInWindow: win.maxSpeed,
                lane: ctrl.targetLane,
                stoppedInWindow: win.stopped,
                blinker: ctrl.blinker,
              };
              const result = evaluateEvent(ev, snap);
              onEventResult({ event: ev, passed: result.passed, message: result.message });
            }
          }

          if (this.distanceM >= scenario.longueur_m) {
            this.finished = true;
            onComplete();
          }
        }

        // Rendu
        this.drawWorld(w, h);
        this.drawCar(w, h, ctrl.blinker);

        // Mise à jour HUD React (throttled ~10 fps)
        const now = performance.now();
        if (now - this.lastHudPush > 90) {
          this.lastHudPush = now;
          let activeEvent: ScenarioEvent | null = null;
          let upcomingDist: number | null = null;
          for (const ev of scenario.evenements) {
            if (!this.evaluated.has(ev.id) && ev.declencheur_m >= this.distanceM - 15) {
              activeEvent = ev;
              upcomingDist = Math.max(0, Math.round(ev.declencheur_m - this.distanceM));
              break;
            }
          }
          onHudUpdate({
            speedKmh: Math.round(this.speedKmh),
            distanceM: Math.min(scenario.longueur_m, Math.round(this.distanceM)),
            totalM: scenario.longueur_m,
            lane: ctrl.targetLane,
            blinker: ctrl.blinker,
            activeEvent,
            upcomingDistanceM: upcomingDist,
          });
        }
      }

      private drawWorld(w: number, h: number) {
        const g = this.g;
        g.clear();
        for (const l of this.labels) l.destroy();
        this.labels = [];

        // Fond environnement
        g.fillStyle(envBg[scenario.environnement] ?? 0x5c646b, 1);
        g.fillRect(0, 0, w, h);

        const roadW = Math.min(w * 0.62, 340);
        const roadLeft = (w - roadW) / 2;
        const roadRight = roadLeft + roadW;

        // Accotement
        g.fillStyle(0xd8d2c2, 0.35);
        g.fillRect(roadLeft - 14, 0, 14, h);
        g.fillRect(roadRight, 0, 14, h);

        // Chaussée bitume
        g.fillStyle(0x23272b, 1);
        g.fillRect(roadLeft, 0, roadW, h);

        // Lignes de rive
        g.fillStyle(0xf5f2ea, 0.9);
        g.fillRect(roadLeft + 6, 0, 4, h);
        g.fillRect(roadRight - 10, 0, 4, h);

        // Ligne médiane discontinue
        const dashPeriod = 72;
        const offset = this.roadScroll % dashPeriod;
        g.fillStyle(0xf5f2ea, 0.85);
        for (let y = offset - dashPeriod; y < h; y += dashPeriod) {
          g.fillRect(w / 2 - 3, y, 6, 38);
        }

        // Éléments des événements (panneaux, feux, agent, voie ferrée, carrefour)
        const carY = h * 0.74;
        for (const ev of scenario.evenements) {
          const dyM = ev.declencheur_m - this.distanceM;
          const y = carY - dyM * PX_PER_METER;
          if (y < -120 || y > h + 120) continue;

          // Passage à niveau : traverses de rail
          if (ev.type === 'passage_niveau') {
            g.fillStyle(0x5d4037, 1);
            g.fillRect(roadLeft - 24, y - 18, roadW + 48, 36);
            g.fillStyle(0xb0bec5, 1);
            g.fillRect(roadLeft - 24, y - 12, roadW + 48, 5);
            g.fillRect(roadLeft - 24, y + 7, roadW + 48, 5);
          }

          // Carrefour : route transversale
          if (ev.type === 'priorite') {
            g.fillStyle(0x23272b, 1);
            g.fillRect(0, y - 48, w, 96);
            g.fillStyle(0xf5f2ea, 0.8);
            g.fillRect(roadLeft, y + 48, roadW, 6);
          }

          // Travaux : cônes orange
          if (ev.sign_id?.startsWith('temp-')) {
            for (let c = 0; c < 3; c++) {
              g.fillStyle(0xc8102e, 1);
              g.fillCircle(roadRight - 28, y - 26 + c * 26, 7);
              g.fillStyle(0xffffff, 1);
              g.fillCircle(roadRight - 28, y - 26 + c * 26, 3);
            }
          }

          // Ligne STOP
          if (ev.action_attendue === 'arreter' && ev.type !== 'agent') {
            g.fillStyle(0xf5f2ea, 1);
            g.fillRect(roadLeft + 12, y, roadW - 24, 7);
          }

          // Feu tricolore
          if (ev.type === 'feu') {
            const fx = roadRight + 26;
            g.fillStyle(0x1c1f22, 1);
            g.fillRoundedRect(fx - 12, y - 28, 24, 56, 6);
            g.fillStyle(ev.feu_couleur === 'rouge' ? 0xc8102e : 0x3a2326, 1);
            g.fillCircle(fx, y - 16, 6);
            g.fillStyle(ev.feu_couleur === 'jaune' ? 0xffc72c : 0x3d351e, 1);
            g.fillCircle(fx, y, 6);
            g.fillStyle(ev.feu_couleur === 'vert' ? 0x009e60 : 0x1e3a2c, 1);
            g.fillCircle(fx, y + 16, 6);
          }

          // Agent de circulation
          if (ev.type === 'agent') {
            const ax = w / 2;
            g.fillStyle(ev.agent_position === 'profil' ? 0xffc72c : 0x0055a4, 1);
            g.fillCircle(ax, y, 16);
            g.lineStyle(3, 0xffffff, 1);
            g.strokeCircle(ax, y, 16);
            const txt = ev.agent_position === 'profil' ? 'PROFIL' : 'FACE';
            const lbl = this.add
              .text(ax, y - 28, txt, {
                fontSize: '11px',
                fontStyle: 'bold',
                color: '#FFFEFA',
                backgroundColor: '#1C1F22',
                padding: { x: 4, y: 2 },
              })
              .setOrigin(0.5);
            this.labels.push(lbl);
          }

          // Panneau au bord droit
          const sign = ev.sign_id ? signsById.get(ev.sign_id) : undefined;
          const sx = roadRight + 32;
          if (sign && ev.type !== 'feu') {
            if (sign.forme === 'triangle') {
              g.fillStyle(
                sign.couleurs.includes('jaune') ? 0xffc72c : 0xfffefa,
                1
              );
              g.lineStyle(5, 0xc8102e, 1);
              g.fillTriangle(sx, y - 18, sx + 19, y + 15, sx - 19, y + 15);
              g.strokeTriangle(sx, y - 18, sx + 19, y + 15, sx - 19, y + 15);
            } else if (sign.forme === 'rond') {
              const isBlue = sign.couleurs[0] === 'bleu';
              g.fillStyle(isBlue ? 0x0055a4 : 0xfffefa, 1);
              g.lineStyle(5, isBlue ? 0xffffff : 0xc8102e, 1);
              g.fillCircle(sx, y, 17);
              g.strokeCircle(sx, y, 17);
            } else {
              g.fillStyle(sign.couleurs.includes('jaune') ? 0xffc72c : 0x0055a4, 1);
              g.lineStyle(3, 0xffffff, 1);
              g.fillRoundedRect(sx - 16, y - 16, 32, 32, 5);
              g.strokeRoundedRect(sx - 16, y - 16, 32, 32, 5);
            }
            const tag = this.add
              .text(sx, y + 26, sign.nom.slice(0, 14), {
                fontSize: '10px',
                fontStyle: 'bold',
                color: '#FFFEFA',
                backgroundColor: 'rgba(28,31,34,0.85)',
                padding: { x: 4, y: 1 },
              })
              .setOrigin(0.5);
            this.labels.push(tag);
          }
        }
      }

      private drawCar(w: number, h: number, blinker: 'none' | 'gauche' | 'droite') {
        const g = this.carG;
        g.clear();
        const cx = w * this.carXRatio;
        const cy = h * 0.74;

        // Ombre
        g.fillStyle(0x000000, 0.3);
        g.fillRoundedRect(cx - 18, cy - 28, 40, 62, 10);

        // Carrosserie (orange ivoirien discret / très lisible sur bitume)
        g.fillStyle(0xf77f00, 1);
        g.lineStyle(2, 0x1c1f22, 1);
        g.fillRoundedRect(cx - 18, cy - 32, 36, 60, 9);
        g.strokeRoundedRect(cx - 18, cy - 32, 36, 60, 9);

        // Pare-brise
        g.fillStyle(0x1c1f22, 0.85);
        g.fillRoundedRect(cx - 13, cy - 16, 26, 13, 4);
        g.fillRoundedRect(cx - 12, cy + 8, 24, 9, 3);

        // Phares
        g.fillStyle(0xfff59d, 0.95);
        g.fillCircle(cx - 11, cy - 30, 3.5);
        g.fillCircle(cx + 11, cy - 30, 3.5);

        // Feux clignotants
        const blinkOn = Math.floor(performance.now() / 280) % 2 === 0;
        if (blinker === 'gauche' && blinkOn) {
          g.fillStyle(0xffc72c, 1);
          g.fillCircle(cx - 18, cy - 24, 5);
          g.fillCircle(cx - 18, cy + 20, 5);
        }
        if (blinker === 'droite' && blinkOn) {
          g.fillStyle(0xffc72c, 1);
          g.fillCircle(cx + 18, cy - 24, 5);
          g.fillCircle(cx + 18, cy + 20, 5);
        }
      }
    }

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: parent.clientWidth || 360,
      height: parent.clientHeight || 420,
      backgroundColor: '#23272b',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [DriveScene],
    });

    const onVisibility = () => {
      if (document.hidden) controlsRef.current.paused = true;
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      destroyed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      game.destroy(true);
    };
  }, [scenario, signsById, controlsRef, onHudUpdate, onEventResult, onPriorityTrigger, onComplete, priorityPauseRef]);

  return <div ref={containerRef} className="w-full h-full touch-none select-none" />;
}
