import { useEffect, useRef } from 'react';
import type { Scenario, ScenarioEvent, Sign } from '../content/schemas';
import { evaluateEvent, type TelemetrySnapshot } from './rules/evaluateEvent';
import { EngineSound, playSpeedBump } from '../utils/sound';

export type CameraView = 'cockpit' | 'chase';

export interface DriveControlsRef {
  accel: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  blinker: 'none' | 'gauche' | 'droite';
  paused: boolean;
}

export interface HudSnapshot {
  speedKmh: number;
  distanceM: number;
  totalM: number;
  lane: 'gauche' | 'droite';
  blinker: 'none' | 'gauche' | 'droite';
  steerAngle: number;
  activeEvent: ScenarioEvent | null;
  upcomingDistanceM: number | null;
}

interface DrivingCanvasProps {
  scenario: Scenario;
  signsById: Map<string, Sign>;
  view: CameraView;
  controlsRef: React.MutableRefObject<DriveControlsRef>;
  priorityPauseRef: React.MutableRefObject<boolean>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onEventResult: (res: { event: ScenarioEvent; passed: boolean; message: string }) => void;
  onPriorityTrigger: (event: ScenarioEvent) => void;
  onComplete: () => void;
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Paysage urbain / skyline de ville moderne à l'horizon */
function drawCitySkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  shiftX: number
) {
  ctx.save();
  const buildings: Array<[number, number, number, string]> = [
    [-0.08, 0.07, 46, '#334E68'],
    [0.01, 0.06, 82, '#243B53'],
    [0.08, 0.09, 54, '#486581'],
    [0.18, 0.055, 118, '#1F3A56'],
    [0.24, 0.07, 72, '#3D5A73'],
    [0.32, 0.08, 52, '#4A6984'],
    [0.42, 0.06, 132, '#1A344D'],
    [0.49, 0.065, 96, '#2F4D6B'],
    [0.57, 0.075, 62, '#3E5C78'],
    [0.65, 0.05, 110, '#203B57'],
    [0.71, 0.08, 76, '#365370'],
    [0.80, 0.065, 94, '#243B53'],
    [0.88, 0.08, 58, '#486581'],
    [0.96, 0.07, 84, '#2D4A66'],
  ];

  const offset = (shiftX * 0.08) % w;
  for (const [rx, rw, bh, col] of buildings) {
    const x = rx * w + offset;
    const bw = rw * w;
    const y = horizonY - bh;
    const grad = ctx.createLinearGradient(x, y, x, horizonY);
    grad.addColorStop(0, col);
    grad.addColorStop(1, '#9EB8CF');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, bw, bh);

    // Subtle glass window grid
    ctx.fillStyle = 'rgba(255, 250, 230, 0.16)';
    for (let wy = y + 8; wy < horizonY - 12; wy += 12) {
      for (let wx = x + 6; wx < x + bw - 8; wx += 11) {
        ctx.fillRect(wx, wy, 5, 6);
      }
    }
  }
  ctx.restore();
}

/** Immeubles réalistes bordant la route en perspective */
function drawCityBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  heightFactor: number,
  facadeColor: string,
  accentColor: string,
  onRight: boolean
) {
  if (scale < 0.08 || scale > 2.8) return;
  const bw = 66 * scale;
  const bh = 115 * scale * heightFactor;
  const bx = onRight ? x : x - bw;
  const by = y - bh;

  ctx.save();
  // Building main facade
  const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
  grad.addColorStop(0, facadeColor);
  grad.addColorStop(1, onRight ? '#CBD5E1' : '#94A3B8');
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by, bw, bh);

  // Roof cornice
  ctx.fillStyle = '#334155';
  ctx.fillRect(bx - 2 * scale, by, bw + 4 * scale, 5 * scale);

  // Ground floor storefront awning
  ctx.fillStyle = accentColor;
  ctx.fillRect(bx + 2 * scale, y - 22 * scale, bw - 4 * scale, 5 * scale);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(bx + 6 * scale, y - 17 * scale, bw - 12 * scale, 17 * scale);

  // Windows
  const cols = 3;
  const rows = Math.max(2, Math.floor(heightFactor * 4));
  const ww = (bw - 18 * scale) / cols;
  const wh = 13 * scale;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = bx + 6 * scale + c * (ww + 3 * scale);
      const wy = by + 12 * scale + r * (wh + 8 * scale);
      if (wy + wh > y - 26 * scale) continue;
      ctx.fillStyle = (r + c) % 3 === 0 ? '#FEF3C7' : '#334155';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx, wy, ww * 0.4, wh);
    }
  }
  ctx.restore();
}

function drawStreetLamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  onRight: boolean
) {
  if (scale < 0.08 || scale > 2.5) return;
  const h = 84 * scale;
  const arm = (onRight ? -22 : 22) * scale;
  ctx.save();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(1.2, 3.5 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + arm, y - h - 4 * scale);
  ctx.stroke();

  ctx.fillStyle = '#FEF9C3';
  ctx.beginPath();
  ctx.ellipse(x + arm, y - h - 2 * scale, 6 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPalmTree(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  if (scale < 0.08 || scale > 2.6) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#5D4037';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(5, -28, 1, -58);
  ctx.stroke();

  const angles = [-2.5, -1.8, -1.1, -0.4, 0.25, 2.85];
  for (const a of angles) {
    ctx.save();
    ctx.translate(1, -58);
    ctx.rotate(a);
    ctx.fillStyle = a < 0 ? '#2E7D32' : '#1B5E20';
    ctx.beginPath();
    ctx.ellipse(16, 0, 17, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawSideCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
  facingRight: boolean
) {
  if (scale < 0.1 || scale > 2.4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facingRight ? scale : -scale, scale);

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 36, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  drawRoundRect(ctx, -34, -18, 68, 22, 6);
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-22, -18);
  ctx.lineTo(-14, -34);
  ctx.lineTo(14, -34);
  ctx.lineTo(24, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(-18, -19);
  ctx.lineTo(-12, -31);
  ctx.lineTo(12, -31);
  ctx.lineTo(19, -19);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-20, 4, 8, 0, Math.PI * 2);
  ctx.arc(20, 4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.arc(-20, 4, 3.5, 0, Math.PI * 2);
  ctx.arc(20, 4, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(28, -14, 6, 6);
  ctx.restore();
}

/** Piéton réaliste articulé (tête, cheveux, veste, pantalon, chaussures, ombre) */
function drawPedestrian(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  phase: number,
  shirtColor: string,
  walking: boolean
) {
  if (scale < 0.12 || scale > 2.4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const swing = walking ? Math.sin(phase) * 9 : 0;
  const bob = walking ? Math.abs(Math.cos(phase)) * 2 : 0;

  // Ombre au sol douce
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Jambe arrière
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -22 - bob);
  ctx.lineTo(-3 - swing * 0.85, -3);
  ctx.stroke();
  // Chaussure arrière
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(-2 - swing * 0.85, -1, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Jambe avant
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(2, -22 - bob);
  ctx.lineTo(3 + swing * 0.85, -3);
  ctx.stroke();
  // Chaussure avant
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.ellipse(4 + swing * 0.85, -1, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bras arrière
  ctx.strokeStyle = '#6D4C41';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-5, -40 - bob);
  ctx.lineTo(-7 + swing * 0.85, -24 - bob);
  ctx.stroke();

  // Buste / chemise avec volume
  const torsoGrad = ctx.createLinearGradient(-8, -46, 8, -22);
  torsoGrad.addColorStop(0, shirtColor);
  torsoGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = torsoGrad;
  drawRoundRect(ctx, -8, -44 - bob, 16, 25, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Bras avant (manche + avant-bras)
  ctx.strokeStyle = shirtColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, -40 - bob);
  ctx.lineTo(9 - swing * 0.5, -31 - bob);
  ctx.stroke();
  ctx.strokeStyle = '#6D4C41';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(9 - swing * 0.5, -31 - bob);
  ctx.lineTo(10 - swing * 0.9, -22 - bob);
  ctx.stroke();

  // Cou
  ctx.fillStyle = '#5D4037';
  ctx.fillRect(-3, -49 - bob, 6, 6);

  // Tête & cheveux réalistes
  ctx.fillStyle = '#6D4C41';
  ctx.beginPath();
  ctx.ellipse(0, -54 - bob, 7.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cheveux
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.arc(0, -56 - bob, 7.6, Math.PI * 0.95, Math.PI * 2.08);
  ctx.fill();
  // Oreille & reflet visage
  ctx.fillStyle = '#8D6E63';
  ctx.beginPath();
  ctx.arc(3, -53 - bob, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSmallStopPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  if (scale < 0.1 || scale > 2.5) return;
  ctx.save();
  ctx.translate(x, y);
  const poleH = 60 * scale;
  ctx.fillStyle = '#64748B';
  ctx.fillRect(-2 * scale, -poleH, 4 * scale, poleH);
  const r = 15 * scale;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i + Math.PI / 8;
    const px = Math.cos(a) * r;
    const py = -poleH + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#D91E2A';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1, 2 * scale);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.max(6, 10 * scale)}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', 0, -poleH);
  ctx.restore();
}

/**
 * Dessine chaque panneau routier AVEC son vrai pictogramme lisible (aucun carré bleu vide !)
 */
function drawRoadsideSign(
  ctx: CanvasRenderingContext2D,
  sign: Sign | undefined,
  event: ScenarioEvent,
  sx: number,
  sy: number,
  scale: number
) {
  if (scale < 0.08 || scale > 3.2) return;
  ctx.save();
  ctx.translate(sx, sy);

  const poleH = 92 * scale;
  // Pole shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(3 * scale, 0, 12 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#64748B';
  ctx.fillRect(-3 * scale, -poleH, 6 * scale, poleH);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(-1 * scale, -poleH, 2 * scale, poleH);

  const headY = -poleH;
  const r = 25 * scale;
  const id = sign?.id ?? '';

  // Feu tricolore (couleur dynamique rouge → vert → jaune)
  if (event.type === 'feu') {
    const activeLight = event.feu_couleur ?? 'rouge';
    ctx.fillStyle = '#0F172A';
    drawRoundRect(ctx, -14 * scale, headY - 38 * scale, 28 * scale, 68 * scale, 7 * scale);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.stroke();

    const lights: Array<[number, string, boolean]> = [
      [-21 * scale, '#EF4444', activeLight === 'rouge'],
      [-4 * scale, '#FACC15', activeLight === 'jaune'],
      [13 * scale, '#22C55E', activeLight === 'vert'],
    ];
    for (const [ly, col, on] of lights) {
      ctx.beginPath();
      ctx.arc(0, headY + ly, 7.5 * scale, 0, Math.PI * 2);
      ctx.fillStyle = on ? col : '#1E293B';
      ctx.fill();
      if (on) {
        ctx.shadowColor = col;
        ctx.shadowBlur = 14 * scale;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
    return;
  }

  // Panneaux rectangulaires ZONE 30 / FIN ZONE 30
  if (id === 'zone-30-debut' || id === 'zone-30-fin') {
    const isFin = id === 'zone-30-fin';
    drawRoundRect(ctx, -r * 0.95, headY - r * 1.15, r * 1.9, r * 2.25, 4 * scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.2, 2.5 * scale);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = `800 ${Math.max(6, 9 * scale)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isFin ? 'FIN DE ZONE' : 'ZONE', 0, headY - r * 0.72);

    ctx.beginPath();
    ctx.arc(0, headY + r * 0.2, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = isFin ? '#64748B' : '#D91E2A';
    ctx.lineWidth = Math.max(1.5, 4.5 * scale);
    ctx.stroke();

    ctx.fillStyle = isFin ? '#64748B' : '#0F172A';
    ctx.font = `800 ${Math.max(7, 17 * scale)}px "Barlow Condensed", sans-serif`;
    ctx.fillText('30', 0, headY + r * 0.22);

    if (isFin) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(1.5, 4 * scale);
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, headY + r * 0.92);
      ctx.lineTo(r * 0.78, headY - r * 0.92);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Triangles de danger (blancs ou jaunes temporaires)
  if (sign?.forme === 'triangle') {
    const isYellow = sign.couleurs.includes('jaune');
    ctx.beginPath();
    ctx.moveTo(0, headY - r * 1.15);
    ctx.lineTo(r * 1.18, headY + r * 0.85);
    ctx.lineTo(-r * 1.18, headY + r * 0.85);
    ctx.closePath();
    ctx.fillStyle = isYellow ? '#FFC72C' : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 5.5 * scale);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#D91E2A';
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#0F172A';
    if (id.includes('virage-droite')) {
      ctx.lineWidth = Math.max(1.5, 4 * scale);
      ctx.beginPath();
      ctx.moveTo(-4 * scale, headY + 12 * scale);
      ctx.quadraticCurveTo(-4 * scale, headY - 4 * scale, 10 * scale, headY - 4 * scale);
      ctx.stroke();
    } else if (id.includes('cassis')) {
      ctx.beginPath();
      ctx.moveTo(-14 * scale, headY + 12 * scale);
      ctx.quadraticCurveTo(-7 * scale, headY - 2 * scale, 0, headY + 7 * scale);
      ctx.quadraticCurveTo(7 * scale, headY - 2 * scale, 14 * scale, headY + 12 * scale);
      ctx.fill();
    } else if (id.includes('travaux')) {
      ctx.beginPath();
      ctx.arc(-2 * scale, headY - 4 * scale, 3 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5 * scale, headY, 6 * scale, 10 * scale);
      ctx.beginPath();
      ctx.moveTo(4 * scale, headY + 13 * scale);
      ctx.lineTo(15 * scale, headY + 13 * scale);
      ctx.lineTo(10 * scale, headY + 4 * scale);
      ctx.closePath();
      ctx.fill();
    } else if (id.includes('pn-')) {
      ctx.fillRect(-10 * scale, headY + 2 * scale, 18 * scale, 7 * scale);
      ctx.fillRect(3 * scale, headY - 4 * scale, 5 * scale, 7 * scale);
    } else {
      ctx.font = `800 ${Math.max(8, 22 * scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, headY + r * 0.18);
    }
    ctx.restore();
    return;
  }

  // Octogone STOP
  if (sign?.forme === 'octogone') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = Math.cos(a) * r;
      const py = headY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#D91E2A';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1, 3 * scale);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.max(7, 15 * scale)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', 0, headY);
    ctx.restore();
    return;
  }

  // Croix passage à niveau
  if (sign?.forme === 'croix') {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(3, 10 * scale);
    ctx.beginPath();
    ctx.moveTo(-r, headY - r * 0.7);
    ctx.lineTo(r, headY + r * 0.7);
    ctx.moveTo(r, headY - r * 0.7);
    ctx.lineTo(-r, headY + r * 0.7);
    ctx.stroke();
    ctx.strokeStyle = '#D91E2A';
    ctx.lineWidth = Math.max(2, 6 * scale);
    ctx.stroke();
    if (id.includes('stop')) {
      ctx.fillStyle = '#D91E2A';
      ctx.fillRect(-14 * scale, headY + 14 * scale, 28 * scale, 12 * scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.max(6, 9 * scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('STOP', 0, headY + 20 * scale);
    }
    ctx.restore();
    return;
  }

  // Ronds (interdiction / obligation / stationnement / fin)
  if (sign?.forme === 'rond') {
    const isBlue = sign.couleurs[0] === 'bleu';
    const isFinInterd = sign.categorie === 'fin_interdiction';
    ctx.beginPath();
    ctx.arc(0, headY, r, 0, Math.PI * 2);
    ctx.fillStyle = isBlue ? '#0052A3' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = isFinInterd ? '#0F172A' : isBlue ? (id.startsWith('stat-') ? '#D91E2A' : '#FFFFFF') : '#D91E2A';
    ctx.lineWidth = Math.max(1.5, 6 * scale);
    ctx.stroke();

    if (id === 'stat-arret-et-stat-interdits') {
      ctx.strokeStyle = '#D91E2A';
      ctx.lineWidth = Math.max(1.5, 5 * scale);
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, headY - r * 0.65);
      ctx.lineTo(r * 0.65, headY + r * 0.65);
      ctx.moveTo(r * 0.65, headY - r * 0.65);
      ctx.lineTo(-r * 0.65, headY + r * 0.65);
      ctx.stroke();
    } else if (isFinInterd) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(1.5, 5 * scale);
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, headY + r * 0.65);
      ctx.lineTo(r * 0.65, headY - r * 0.65);
      ctx.stroke();
    } else if (id === 'interd-depasser') {
      ctx.fillStyle = '#D91E2A';
      ctx.fillRect(-13 * scale, headY - 4 * scale, 10 * scale, 8 * scale);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(3 * scale, headY - 4 * scale, 10 * scale, 8 * scale);
    } else if (id === 'oblig-contournement-gauche') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, 5 * scale);
      ctx.beginPath();
      ctx.moveTo(10 * scale, headY - 10 * scale);
      ctx.lineTo(-10 * scale, headY + 10 * scale);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12 * scale, headY + 12 * scale);
      ctx.lineTo(-2 * scale, headY + 12 * scale);
      ctx.lineTo(-12 * scale, headY + 2 * scale);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else {
      ctx.fillStyle = isBlue ? '#FFFFFF' : '#0F172A';
      ctx.font = `800 ${Math.max(7, 19 * scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txt =
        sign.visuel?.label ?? (id.includes('30') ? '30' : id.includes('50') ? '50' : '');
      if (txt) ctx.fillText(txt.slice(0, 4), 0, headY + 1);
    }
    ctx.restore();
    return;
  }

  // Losange prioritaire
  if (sign?.forme === 'losange') {
    ctx.beginPath();
    ctx.moveTo(0, headY - r * 1.1);
    ctx.lineTo(r * 1.1, headY);
    ctx.lineTo(0, headY + r * 1.1);
    ctx.lineTo(-r * 1.1, headY);
    ctx.closePath();
    ctx.fillStyle = '#FFC72C';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, 4 * scale);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Carrés d'indication AVEC VRAI PICTOGRAMME (plus jamais de carré bleu vide !)
  drawRoundRect(ctx, -r * 0.98, headY - r * 0.98, r * 1.96, r * 1.96, 5 * scale);
  ctx.fillStyle = '#0052A3';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1, 3 * scale);
  ctx.stroke();

  if (id === 'ind-ralentisseur') {
    // Triangle blanc + dos d'âne noir
    ctx.beginPath();
    ctx.moveTo(0, headY - r * 0.7);
    ctx.lineTo(r * 0.72, headY + r * 0.6);
    ctx.lineTo(-r * 0.72, headY + r * 0.6);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-r * 0.48, headY + r * 0.52);
    ctx.quadraticCurveTo(0, headY + r * 0.02, r * 0.48, headY + r * 0.52);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'ind-passage-pieton') {
    // Triangle blanc + piéton + bandes
    ctx.beginPath();
    ctx.moveTo(0, headY - r * 0.72);
    ctx.lineTo(r * 0.74, headY + r * 0.62);
    ctx.lineTo(-r * 0.74, headY + r * 0.62);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, headY - r * 0.25, 3 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-3 * scale, headY - r * 0.12, 6 * scale, 10 * scale);
    for (let k = -2; k <= 2; k++) {
      ctx.fillRect(k * 5.5 * scale - 1.5 * scale, headY + r * 0.36, 3 * scale, 4 * scale);
    }
  } else if (id === 'ind-autoroute-entree' || id === 'ind-autoroute-fin') {
    // Symbole autoroute blanc
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-12 * scale, headY + 14 * scale);
    ctx.lineTo(-4 * scale, headY - 12 * scale);
    ctx.lineTo(-1 * scale, headY - 12 * scale);
    ctx.lineTo(-7 * scale, headY + 14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12 * scale, headY + 14 * scale);
    ctx.lineTo(4 * scale, headY - 12 * scale);
    ctx.lineTo(1 * scale, headY - 12 * scale);
    ctx.lineTo(7 * scale, headY + 14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-14 * scale, headY - 2 * scale, 28 * scale, 4 * scale);
    if (id === 'ind-autoroute-fin') {
      ctx.strokeStyle = '#D91E2A';
      ctx.lineWidth = Math.max(1.5, 4.5 * scale);
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, headY + r * 0.72);
      ctx.lineTo(r * 0.72, headY - r * 0.72);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.max(8, 22 * scale)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign?.visuel?.label?.slice(0, 3) ?? 'i', 0, headY + 1);
  }

  ctx.restore();
}

/**
 * Berline réaliste vue de derrière avec PNEUS AVANT qui pivotent visiblement quand on tourne !
 */
function drawRearCar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  steerAngle: number,
  isBraking: boolean,
  blinker: 'none' | 'gauche' | 'droite',
  bounce: number
) {
  const cx = w / 2 + steerAngle * 20;
  const cy = h - 86 + bounce;

  ctx.save();
  ctx.translate(cx, cy);
  // Inclinaison & rotation réalistes de la carrosserie pendant le virage
  ctx.rotate(steerAngle * 0.085);

  // Reflet lumineux rouge projeté sur l'asphalte au freinage !
  if (isBraking) {
    const glowGrad = ctx.createRadialGradient(0, 56, 8, 0, 56, 105);
    glowGrad.addColorStop(0, 'rgba(255, 30, 45, 0.42)');
    glowGrad.addColorStop(1, 'rgba(255, 30, 45, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.ellipse(0, 58, 112, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ombre réaliste sous la voiture
  const shGrad = ctx.createRadialGradient(0, 56, 12, 0, 56, 98);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(0, 56, 102, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // === PNEUS AVANT BIEN VISIBLES QUI PIVOTENT FORTEMENT QUAND ON TOURNE ===
  const frontShift = steerAngle * 22;
  const frontWheelAngle = steerAngle * 0.62;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 76 + frontShift * 0.55, 6);
    ctx.rotate(frontWheelAngle);
    ctx.fillStyle = '#090D14';
    drawRoundRect(ctx, -13, -18, 26, 36, 6);
    ctx.fill();
    // Flanc / jante métallique visible en virage
    ctx.fillStyle = side < 0 ? '#94A3B8' : '#64748B';
    ctx.fillRect(side < 0 ? -12 : 8, -12, 4, 24);
    ctx.restore();
  }

  // Pneus arrière larges avec bande de roulement
  ctx.fillStyle = '#0B0F17';
  drawRoundRect(ctx, -78, 22, 28, 36, 6);
  ctx.fill();
  drawRoundRect(ctx, 50, 22, 28, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-72, 26, 4, 28);
  ctx.fillRect(-62, 26, 4, 28);
  ctx.fillRect(56, 26, 4, 28);
  ctx.fillRect(66, 26, 4, 28);

  // Diffuseur arrière sportif noir mat
  ctx.fillStyle = '#111827';
  drawRoundRect(ctx, -72, 34, 144, 18, 6);
  ctx.fill();

  // Carrosserie basse blanc nacré métallisé
  const bodyGrad = ctx.createLinearGradient(-80, -18, 80, 44);
  bodyGrad.addColorStop(0, '#E2E8F0');
  bodyGrad.addColorStop(0.28, '#FFFFFF');
  bodyGrad.addColorStop(0.55, '#F1F5F9');
  bodyGrad.addColorStop(0.85, '#CBD5E1');
  bodyGrad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-78, 34);
  ctx.lineTo(-82, 4);
  ctx.quadraticCurveTo(-80, -12, -62, -14);
  ctx.lineTo(62, -14);
  ctx.quadraticCurveTo(80, -12, 82, 4);
  ctx.lineTo(78, 34);
  ctx.quadraticCurveTo(0, 40, -78, 34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Aileron discret / lèvre de coffre
  ctx.fillStyle = '#062A52';
  drawRoundRect(ctx, -64, -15, 128, 5, 2.5);
  ctx.fill();

  // Toit & vitre arrière teintée (léger décalage de parallaxe pour sentir l'avant tourner)
  const cabinShift = steerAngle * 11;
  const roofGrad = ctx.createLinearGradient(0, -56, 0, -14);
  roofGrad.addColorStop(0, '#FFFFFF');
  roofGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = roofGrad;
  ctx.beginPath();
  ctx.moveTo(-62 + cabinShift * 0.3, -12);
  ctx.lineTo(-46 + cabinShift, -50);
  ctx.quadraticCurveTo(cabinShift, -60, 46 + cabinShift, -50);
  ctx.lineTo(62 + cabinShift * 0.3, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Antenne requin
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(-3 + cabinShift, -55);
  ctx.lineTo(cabinShift, -65);
  ctx.lineTo(3 + cabinShift, -55);
  ctx.closePath();
  ctx.fill();

  // Lunette arrière avec reflet du ciel
  const glassGrad = ctx.createLinearGradient(0, -48, 0, -14);
  glassGrad.addColorStop(0, '#0F172A');
  glassGrad.addColorStop(0.5, '#1E3A5F');
  glassGrad.addColorStop(1, '#091526');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(-50 + cabinShift * 0.35, -15);
  ctx.lineTo(-39 + cabinShift, -43);
  ctx.quadraticCurveTo(cabinShift, -50, 39 + cabinShift, -43);
  ctx.lineTo(50 + cabinShift * 0.35, -15);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(-32, -41);
  ctx.lineTo(-6, -44);
  ctx.lineTo(-20, -16);
  ctx.lineTo(-40, -16);
  ctx.closePath();
  ctx.fill();

  // Bandeau LED arrière lumineux
  const brakeGlow = isBraking ? '#FF1E2D' : '#991B1B';
  if (isBraking) {
    ctx.shadowColor = '#FF1E2D';
    ctx.shadowBlur = 24;
  }
  ctx.fillStyle = brakeGlow;
  ctx.fillRect(-72, -1, 144, 4);
  drawRoundRect(ctx, -76, -4, 34, 12, 4);
  ctx.fill();
  drawRoundRect(ctx, 42, -4, 34, 12, 4);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Liseré orange discret
  ctx.fillStyle = '#FD8402';
  ctx.fillRect(-38, 12, 76, 3);

  // Plaque CI 225
  drawRoundRect(ctx, -27, 20, 54, 14, 3);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#FD8402';
  ctx.fillRect(-26, 21, 6, 12);
  ctx.fillStyle = '#009940';
  ctx.fillRect(20, 21, 6, 12);
  ctx.fillStyle = '#062A52';
  ctx.font = '800 8px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CI 225', 0, 27.5);

  // Clignotants orange lumineux
  const blinkOn = Math.floor(performance.now() / 280) % 2 === 0;
  if (blinker === 'gauche' && blinkOn) {
    ctx.fillStyle = '#FACC15';
    ctx.shadowColor = '#FACC15';
    ctx.shadowBlur = 20;
    drawRoundRect(ctx, -76, 9, 20, 8, 3);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (blinker === 'droite' && blinkOn) {
    ctx.fillStyle = '#FACC15';
    ctx.shadowColor = '#FACC15';
    ctx.shadowBlur = 20;
    drawRoundRect(ctx, 56, 9, 20, 8, 3);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Pots d'échappement chromés
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.arc(-44, 44, 5.5, 0, Math.PI * 2);
  ctx.arc(44, 44, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-44, 44, 3.5, 0, Math.PI * 2);
  ctx.arc(44, 44, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Rétroviseurs latéraux
  ctx.fillStyle = '#F1F5F9';
  drawRoundRect(ctx, -88, -18, 20, 10, 4);
  ctx.fill();
  drawRoundRect(ctx, 68, -18, 20, 10, 4);
  ctx.fill();

  ctx.restore();
}

function drawCockpitOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  speedKmh: number,
  steerAngle: number,
  blinker: 'none' | 'gauche' | 'droite',
  roadOffset: number,
  bounce: number
) {
  const blinkOn = Math.floor(performance.now() / 280) % 2 === 0;

  // Rétroviseur central
  const mrW = Math.min(220, w * 0.36);
  const mrH = 42;
  const mrX = (w - mrW) / 2;
  const mrY = 12;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(w / 2 - 4, 0, 8, mrY + 4);
  drawRoundRect(ctx, mrX - 5, mrY - 4, mrW + 10, mrH + 8, 12);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  ctx.save();
  drawRoundRect(ctx, mrX, mrY, mrW, mrH, 8);
  ctx.clip();
  const skyGrad = ctx.createLinearGradient(0, mrY, 0, mrY + mrH * 0.5);
  skyGrad.addColorStop(0, '#5DA9E9');
  skyGrad.addColorStop(1, '#DCEEFF');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(mrX, mrY, mrW, mrH * 0.52);
  ctx.fillStyle = '#6B7280';
  ctx.fillRect(mrX, mrY + mrH * 0.52, mrW, mrH * 0.48);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 14, mrY + mrH * 0.52);
  ctx.lineTo(w / 2 + 14, mrY + mrH * 0.52);
  ctx.lineTo(w / 2 + 54, mrY + mrH);
  ctx.lineTo(w / 2 - 54, mrY + mrH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  const rDash = (roadOffset * 0.4) % 16;
  ctx.fillRect(w / 2 - 1.5, mrY + mrH * 0.55 + rDash, 3, 6);
  ctx.restore();

  drawRoundRect(ctx, mrX, mrY, mrW, mrH, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tableau de bord
  const dashTop = h - 102 + bounce * 0.5;
  ctx.fillStyle = '#0B1220';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, dashTop + 18);
  ctx.quadraticCurveTo(w * 0.25, dashTop - 6, w * 0.5, dashTop - 8);
  ctx.quadraticCurveTo(w * 0.75, dashTop - 6, w, dashTop + 18);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.stroke();

  const clW = Math.min(250, w * 0.42);
  const clH = 56;
  const clX = w / 2 - clW / 2;
  const clY = dashTop + 4;
  drawRoundRect(ctx, clX, clY, clW, clH, 14);
  ctx.fillStyle = '#020617';
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(speedKmh)}`, w / 2, clY + 24);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 10px "Atkinson Hyperlegible", sans-serif';
  ctx.fillText('km/h  •  D', w / 2, clY + 44);

  ctx.font = '800 18px sans-serif';
  ctx.fillStyle = blinker === 'gauche' && blinkOn ? '#22C55E' : '#1E293B';
  ctx.fillText('◀', clX + 26, clY + 28);
  ctx.fillStyle = blinker === 'droite' && blinkOn ? '#22C55E' : '#1E293B';
  ctx.fillText('▶', clX + clW - 26, clY + 28);

  const speedPct = Math.min(1, speedKmh / 100);
  ctx.beginPath();
  ctx.arc(w / 2, clY + 34, 46, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, clY + 34, 46, Math.PI * 1.15, Math.PI * (1.15 + speedPct * 0.7));
  ctx.strokeStyle = speedKmh > 55 ? '#FD8402' : '#0AB449';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Volant interactif
  const swX = w / 2;
  const swY = h + 18 + bounce * 0.4;
  const swR = Math.min(108, w * 0.24);

  ctx.save();
  ctx.translate(swX, swY);
  ctx.rotate(steerAngle * 1.05);

  ctx.beginPath();
  ctx.arc(0, 0, swR, 0, Math.PI * 2);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, swR, 0, Math.PI * 2);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, swR, -Math.PI / 2 - 0.08, -Math.PI / 2 + 0.08);
  ctx.strokeStyle = '#FD8402';
  ctx.lineWidth = 18;
  ctx.stroke();

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-swR + 14, -4);
  ctx.lineTo(swR - 14, -4);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, swR - 14);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FD8402';
  ctx.fillRect(-10, -2, 20, 4);
  ctx.restore();
}

export function DrivingCanvas({
  scenario,
  signsById,
  view,
  controlsRef,
  priorityPauseRef,
  onHudUpdate,
  onEventResult,
  onPriorityTrigger,
  onComplete,
}: DrivingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const viewRef = useRef(view);
  viewRef.current = view;
  const hudCbRef = useRef(onHudUpdate);
  hudCbRef.current = onHudUpdate;
  const eventCbRef = useRef(onEventResult);
  eventCbRef.current = onEventResult;
  const prioCbRef = useRef(onPriorityTrigger);
  prioCbRef.current = onPriorityTrigger;
  const completeCbRef = useRef(onComplete);
  completeCbRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastHudPush = 0;

    let distanceM = 0;
    let speedKmh = 36;
    let lanePos = 0.5;
    let steerAngle = 0;
    let roadOffset = 0;
    let worldCurve = 0;
    let pedPhase = 0;
    let lightTimer = 0; // Cycle des feux tricolores : 5s rouge → 5s vert → 2s jaune
    let bumpOffset = 0;
    let bumpVel = 0;
    let bumpRoll = 0;
    let finished = false;

    const evaluated = new Set<string>();
    const triggeredPriority = new Set<string>();
    const bumpedEvents = new Set<string>();
    // Progression UNIQUE (0 → 1) par événement : un piéton ou véhicule traverse UNE SEULE FOIS !
    const pedProgressMap = new Map<string, number>();
    const carCrossMap = new Map<string, number>();
    const activeWindows = new Map<
      string,
      { minSpeed: number; maxSpeed: number; stopped: boolean }
    >();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const onVisibility = () => {
      if (document.hidden) controlsRef.current.paused = true;
    };
    document.addEventListener('visibilitychange', onVisibility);

    const engineSound = new EngineSound();
    const unlockAudio = () => engineSound.start();
    engineSound.start();
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      const ctrl = controlsRef.current;
      const isPaused = ctrl.paused || priorityPauseRef.current;

      engineSound.update(speedKmh, ctrl.accel, ctrl.brake, !isPaused && !finished);

      if (!isPaused && !finished) {
        if (ctrl.accel) {
          speedKmh = Math.min(95, speedKmh + 34 * dt);
        } else if (ctrl.brake) {
          speedKmh = Math.max(0, speedKmh - 60 * dt);
        } else {
          if (speedKmh > 42) speedKmh -= 9 * dt;
          else if (speedKmh < 30 && speedKmh > 0.5) speedKmh += 6 * dt;
        }

        const mps = (speedKmh * 1000) / 3600;
        distanceM += mps * dt;
        roadOffset += mps * dt * 22;
        pedPhase += dt * 5.2;
        lightTimer += dt;

        // Courbure progressive de la route
        const targetCurve =
          scenario.environnement === 'virages'
            ? Math.sin(distanceM * 0.022) * 1.15
            : Math.sin(distanceM * 0.011) * 0.28;
        worldCurve += (targetCurve - worldCurve) * Math.min(1, dt * 2.5);

        // Direction PROGRESSIVE et LIBRE sur toute la largeur de la chaussée (+ accotement)
        const steerDir = (ctrl.steerRight ? 1 : 0) - (ctrl.steerLeft ? 1 : 0);
        const speedFactor = Math.max(0.32, Math.min(1, speedKmh / 24));
        const curveDrift = -worldCurve * speedFactor * 0.42 * dt;
        if (steerDir !== 0) {
          lanePos = Math.max(
            -1.15,
            Math.min(1.15, lanePos + steerDir * 1.25 * speedFactor * dt + curveDrift)
          );
          steerAngle += (steerDir - steerAngle) * Math.min(1, dt * 9);
        } else {
          lanePos = Math.max(-1.15, Math.min(1.15, lanePos + curveDrift));
          steerAngle += (0 - steerAngle) * Math.min(1, dt * 6);
        }

        const currentLane: 'gauche' | 'droite' = lanePos < 0 ? 'gauche' : 'droite';

        for (const ev of scenario.evenements) {
          const dist = ev.declencheur_m - distanceM;
          const startM = ev.declencheur_m - ev.fenetre_m;
          const endM = ev.declencheur_m + 18;

          // Effet physique réaliste au passage sur un dos d'âne / ralentisseur / cassis
          if (
            (ev.sign_id === 'ind-ralentisseur' || ev.sign_id === 'danger-cassis') &&
            !bumpedEvents.has(ev.id) &&
            dist <= 2 &&
            dist >= -4
          ) {
            bumpedEvents.add(ev.id);
            const strength = Math.max(0.35, Math.min(2.2, speedKmh / 28));
            // Impulsion vers le haut (essieu avant puis rebond amorti)
            bumpVel -= 145 * strength;
            bumpRoll = (Math.random() > 0.5 ? 1 : -1) * 0.03 * strength;
            playSpeedBump(speedKmh);
          }

          // Déclenche la traversée UNIQUE du piéton (s'arrête sur le trottoir d'en face !)
          if ((ev.sign_id === 'ind-passage-pieton' || ev.type === 'feu') && dist < 95) {
            const p = pedProgressMap.get(ev.id) ?? 0;
            if (p < 1) {
              pedProgressMap.set(ev.id, Math.min(1, p + dt * 0.28));
            }
          }

          // Déclenche le passage UNIQUE des voitures latérales (0 → 1, pas de boucle infinie)
          if ((ev.type === 'priorite' || ev.type === 'feu') && dist < 110) {
            const c = carCrossMap.get(ev.id) ?? 0;
            if (c < 1) {
              carCrossMap.set(ev.id, Math.min(1, c + dt * 0.24));
            }
          }

          if (ev.type === 'priorite') {
            if (!triggeredPriority.has(ev.id) && distanceM >= ev.declencheur_m - 14) {
              triggeredPriority.add(ev.id);
              priorityPauseRef.current = true;
              prioCbRef.current(ev);
            }
            continue;
          }

          if (distanceM >= startM && distanceM <= endM && !evaluated.has(ev.id)) {
            const win = activeWindows.get(ev.id) ?? {
              minSpeed: speedKmh,
              maxSpeed: speedKmh,
              stopped: false,
            };
            win.minSpeed = Math.min(win.minSpeed, speedKmh);
            win.maxSpeed = Math.max(win.maxSpeed, speedKmh);
            if (speedKmh <= 2.5) win.stopped = true;
            activeWindows.set(ev.id, win);
          }

          if (distanceM > endM && !evaluated.has(ev.id)) {
            evaluated.add(ev.id);
            const win = activeWindows.get(ev.id) ?? {
              minSpeed: speedKmh,
              maxSpeed: speedKmh,
              stopped: false,
            };
            const snap: TelemetrySnapshot = {
              speedKmh,
              minSpeedInWindow: win.minSpeed,
              maxSpeedInWindow: win.maxSpeed,
              lane: currentLane,
              stoppedInWindow: win.stopped,
              blinker: ctrl.blinker,
            };
            // Cycle feu tricolore dynamique : 5s rouge → 5s vert → 2s jaune
            const cyclePos = lightTimer % 12;
            const liveLight: 'rouge' | 'vert' | 'jaune' =
              cyclePos < 5 ? 'rouge' : cyclePos < 10 ? 'vert' : 'jaune';
            const evalEv: ScenarioEvent =
              ev.type === 'feu'
                ? {
                    ...ev,
                    feu_couleur: liveLight,
                    action_attendue: liveLight === 'vert' ? 'passer' : 'arreter',
                    msg_ok:
                      liveLight === 'vert'
                        ? 'Bien : tu es passé au feu vert.'
                        : ev.msg_ok,
                    msg_erreur:
                      liveLight === 'vert'
                        ? 'Le feu est vert : avance prudemment sans rester bloqué.'
                        : ev.msg_erreur,
                  }
                : ev;
            const res = evaluateEvent(evalEv, snap);
            eventCbRef.current({ event: evalEv, passed: res.passed, message: res.message });
          }
        }

        if (distanceM >= scenario.longueur_m) {
          finished = true;
          completeCbRef.current();
        }
      }

      // Ressort/amortisseur de la suspension pour l'effet dos d'âne
      if (!isPaused) {
        const springK = 140;
        const damping = 11.5;
        const acc = -springK * bumpOffset - damping * bumpVel;
        bumpVel += acc * dt;
        bumpOffset += bumpVel * dt;
        bumpRoll *= Math.pow(0.06, dt);
        if (Math.abs(bumpOffset) < 0.05 && Math.abs(bumpVel) < 0.5) {
          bumpOffset = 0;
          bumpVel = 0;
        }
      }

      // === RENDU VILLE RÉALISTE ===
      const horizonY = h * (viewRef.current === 'cockpit' ? 0.43 : 0.41) + bumpOffset * 0.65;
      const steerCamShift = -steerAngle * 24 - lanePos * 42;

      // Ciel réaliste chaud et lumineux
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#3B82C4');
      skyGrad.addColorStop(0.55, '#89C2EB');
      skyGrad.addColorStop(1, '#EAF4FC');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 2);

      // Soleil doux
      const sunX = w * 0.72 + steerCamShift * 0.1;
      const sunY = horizonY * 0.3;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 100);
      sunGrad.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
      sunGrad.addColorStop(0.3, 'rgba(255, 235, 170, 0.35)');
      sunGrad.addColorStop(1, 'rgba(255, 235, 170, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 100, 0, Math.PI * 2);
      ctx.fill();

      // Skyline de ville à l'horizon
      drawCitySkyline(ctx, w, horizonY, steerCamShift);

      // Trottoirs / chaussée urbaine en perspective
      const stripCount = 26;
      const roadShift = -lanePos * w * 0.24 - steerAngle * 18;
      const bottomRoadW = w * 0.92;
      const topRoadW = w * 0.05;
      const curveAtP = (p: number) => worldCurve * w * 0.22 * Math.pow(1 - p, 1.8);

      for (let i = 0; i < stripCount; i++) {
        const t0 = i / stripCount;
        const t1 = (i + 1) / stripCount;
        const p0 = t0 * t0;
        const p1 = t1 * t1;
        const y0 = horizonY + p0 * (h - horizonY);
        const y1 = horizonY + p1 * (h - horizonY);

        const stripeIdx = Math.floor((1 / Math.max(0.03, t1)) * 2.5 + roadOffset * 0.08);
        const alt = stripeIdx % 2 === 0;

        // Sol urbain (trottoir gris clair / dalle)
        ctx.fillStyle = alt ? '#B6C0C9' : '#A6B1BC';
        ctx.fillRect(0, y0, w, y1 - y0 + 1);

        const w0 = topRoadW + p0 * (bottomRoadW - topRoadW);
        const w1 = topRoadW + p1 * (bottomRoadW - topRoadW);
        const cx0 = w / 2 + roadShift * p0 + curveAtP(p0);
        const cx1 = w / 2 + roadShift * p1 + curveAtP(p1);

        // Bordures de trottoir
        const cw0 = w0 * 0.05;
        const cw1 = w1 * 0.05;
        ctx.fillStyle = alt ? '#E2E8F0' : '#94A3B8';
        ctx.beginPath();
        ctx.moveTo(cx0 - w0 / 2 - cw0, y0);
        ctx.lineTo(cx0 - w0 / 2, y0);
        ctx.lineTo(cx1 - w1 / 2, y1 + 1);
        ctx.lineTo(cx1 - w1 / 2 - cw1, y1 + 1);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx0 + w0 / 2, y0);
        ctx.lineTo(cx0 + w0 / 2 + cw0, y0);
        ctx.lineTo(cx1 + w1 / 2 + cw1, y1 + 1);
        ctx.lineTo(cx1 + w1 / 2, y1 + 1);
        ctx.closePath();
        ctx.fill();

        // Asphalte réaliste
        ctx.fillStyle = alt ? '#303740' : '#282E36';
        ctx.beginPath();
        ctx.moveTo(cx0 - w0 / 2, y0);
        ctx.lineTo(cx0 + w0 / 2, y0);
        ctx.lineTo(cx1 + w1 / 2, y1 + 1);
        ctx.lineTo(cx1 - w1 / 2, y1 + 1);
        ctx.closePath();
        ctx.fill();

        // Lignes de rive
        ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
        const ew0 = Math.max(1, w0 * 0.015);
        const ew1 = Math.max(1.5, w1 * 0.015);
        ctx.beginPath();
        ctx.moveTo(cx0 - w0 / 2 + ew0, y0);
        ctx.lineTo(cx0 - w0 / 2 + ew0 * 2.1, y0);
        ctx.lineTo(cx1 - w1 / 2 + ew1 * 2.1, y1 + 1);
        ctx.lineTo(cx1 - w1 / 2 + ew1, y1 + 1);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx0 + w0 / 2 - ew0 * 2.1, y0);
        ctx.lineTo(cx0 + w0 / 2 - ew0, y0);
        ctx.lineTo(cx1 + w1 / 2 - ew1, y1 + 1);
        ctx.lineTo(cx1 + w1 / 2 - ew1 * 2.1, y1 + 1);
        ctx.closePath();
        ctx.fill();

        if (alt) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          const dw0 = Math.max(1, w0 * 0.014);
          const dw1 = Math.max(1.5, w1 * 0.014);
          ctx.beginPath();
          ctx.moveTo(cx0 - dw0, y0);
          ctx.lineTo(cx0 + dw0, y0);
          ctx.lineTo(cx1 + dw1, y1 + 1);
          ctx.lineTo(cx1 - dw1, y1 + 1);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Immeubles, lampadaires & palmiers de ville qui défilent en profondeur
      const slotCount = 6;
      const maxDist = 150;
      const facades = ['#E2E8F0', '#F1ECE1', '#DCE6F0', '#ECE8DE'];
      const awnings = ['#FD8402', '#0052A3', '#009940', '#D91E2A'];

      for (let i = slotCount - 1; i >= 0; i--) {
        const slotDist =
          ((i * (maxDist / slotCount) - (distanceM % (maxDist / slotCount))) + maxDist) % maxDist;
        if (slotDist < 4) continue;
        const p = Math.pow(1 - slotDist / maxDist, 2.25);
        const y = horizonY + p * (h - horizonY);
        const roadW = topRoadW + p * (bottomRoadW - topRoadW);
        const cx = w / 2 + roadShift * p + curveAtP(p);
        const scale = 0.16 + p * 1.45;
        const idx = (i + Math.floor(distanceM / (maxDist / slotCount))) % 4;

        drawCityBuilding(
          ctx,
          cx - roadW * 0.78,
          y,
          scale,
          0.9 + (idx % 2) * 0.45,
          facades[idx],
          awnings[idx],
          false
        );
        drawCityBuilding(
          ctx,
          cx + roadW * 0.78,
          y,
          scale,
          1.0 + ((idx + 1) % 2) * 0.35,
          facades[(idx + 2) % 4],
          awnings[(idx + 1) % 4],
          true
        );

        drawStreetLamp(ctx, cx - roadW * 0.56, y, scale, false);
        drawStreetLamp(ctx, cx + roadW * 0.56, y, scale, true);

        if (i % 2 === 0) {
          drawPalmTree(ctx, cx - roadW * 0.66, y, scale * 0.85);
          drawPalmTree(ctx, cx + roadW * 0.66, y, scale * 0.85);
        }
      }

      // Événements du scénario
      const upcoming = [...scenario.evenements]
        .filter((ev) => ev.declencheur_m >= distanceM - 8 && ev.declencheur_m - distanceM <= 165)
        .sort((a, b) => b.declencheur_m - a.declencheur_m);

      for (const ev of upcoming) {
        const dist = ev.declencheur_m - distanceM;
        const norm = Math.max(0.01, Math.min(1, 1 - dist / 165));
        const p = Math.pow(norm, 2.35);
        const y = horizonY + p * (h - horizonY);
        const roadW = topRoadW + p * (bottomRoadW - topRoadW);
        const cx = w / 2 + roadShift * p + curveAtP(p);
        const scale = 0.16 + p * 1.5;

        // Carrefour + STOP latéraux + voitures à passage UNIQUE
        if (ev.type === 'priorite' || ev.type === 'feu') {
          const crossH = Math.max(4, 24 * scale);
          ctx.fillStyle = '#2A3138';
          ctx.fillRect(0, y - crossH / 2, w, crossH);
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(0, y - 1, w, 2);

          drawSmallStopPost(ctx, cx - roadW * 0.6, y, scale * 0.85);
          drawSmallStopPost(ctx, cx + roadW * 0.6, y - crossH * 0.2, scale * 0.85);

          const cProg = carCrossMap.get(ev.id) ?? 0;
          if (cProg > 0 && cProg < 1) {
            const leftCarX = cx - roadW * 1.15 + cProg * roadW * 0.6;
            drawSideCar(ctx, leftCarX, y - 4 * scale, scale * 0.9, '#0052A3', true);
            const rightCarX = cx + roadW * 1.15 - cProg * roadW * 0.6;
            drawSideCar(ctx, rightCarX, y + 6 * scale, scale * 0.9, '#D91E2A', false);
          }
        }

        // Passage piétons + piéton qui traverse UNE SEULE FOIS et s'arrête sur le trottoir !
        if (ev.sign_id === 'ind-passage-pieton' || ev.type === 'feu') {
          const stripes = 7;
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          for (let s = 0; s < stripes; s++) {
            const sx = cx - roadW * 0.44 + (s * (roadW * 0.88)) / stripes;
            ctx.fillRect(sx, y - 6 * scale, (roadW * 0.88) / (stripes * 1.7), 12 * scale);
          }
          const pProg = pedProgressMap.get(ev.id) ?? 0;
          const pedX = cx - roadW * 0.5 + pProg * roadW * 1.0;
          drawPedestrian(ctx, pedX, y, scale * 0.95, pedPhase, '#FD8402', pProg > 0 && pProg < 1);
        }

        // Sens giratoire visible
        if (ev.sign_id === 'oblig-giratoire') {
          ctx.fillStyle = '#2E7D32';
          ctx.beginPath();
          ctx.ellipse(cx, y, roadW * 0.28, 12 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.5, 4 * scale);
          ctx.stroke();
        }

        // Ralentisseur visible peint sur la route !
        if (ev.sign_id === 'ind-ralentisseur') {
          ctx.fillStyle = '#FFC72C';
          ctx.fillRect(cx - roadW * 0.48, y - 5 * scale, roadW * 0.96, 10 * scale);
          ctx.fillStyle = '#0F172A';
          for (let k = -3; k <= 3; k += 2) {
            ctx.fillRect(cx + (k * roadW) / 9, y - 5 * scale, roadW / 9, 10 * scale);
          }
        }

        // Passage à niveau
        if (ev.type === 'passage_niveau') {
          ctx.fillStyle = '#5D4037';
          ctx.fillRect(cx - roadW * 0.56, y - 5 * scale, roadW * 1.12, 10 * scale);
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(cx - roadW * 0.56, y - 3 * scale, roadW * 1.12, 2.5 * scale);
          ctx.fillRect(cx - roadW * 0.56, y + 2 * scale, roadW * 1.12, 2.5 * scale);
        }

        // Ligne STOP
        if (ev.action_attendue === 'arreter' && ev.type !== 'agent') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(cx - roadW * 0.48, y - 2 * scale, roadW * 0.96, Math.max(2, 5 * scale));
        }

        // Cônes de travaux
        if (ev.sign_id?.startsWith('temp-')) {
          const coneX = cx + roadW * 0.25;
          ctx.fillStyle = '#FD8402';
          ctx.beginPath();
          ctx.moveTo(coneX, y - 16 * scale);
          ctx.lineTo(coneX + 8 * scale, y + 2 * scale);
          ctx.lineTo(coneX - 8 * scale, y + 2 * scale);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(coneX - 4 * scale, y - 8 * scale, 8 * scale, 3 * scale);
        }

        // Agent de circulation réaliste (képi, gilet fluorescent, bras levés selon profil/face)
        if (ev.type === 'agent') {
          ctx.save();
          ctx.translate(cx, y);
          ctx.scale(scale, scale);
          const isProfil = ev.agent_position === 'profil';
          // Ombre
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath();
          ctx.ellipse(0, 2, 16, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Jambes pantalon marine
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-7, -24, 6, 24);
          ctx.fillRect(1, -24, 6, 24);
          // Buste gilet jaune fluo
          ctx.fillStyle = isProfil ? '#FACC15' : '#0052A3';
          drawRoundRect(ctx, -10, -48, 20, 26, 5);
          ctx.fill();
          // Bandes réfléchissantes
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(-10, -39, 20, 3);
          ctx.fillRect(-10, -31, 20, 3);
          // Bras
          ctx.strokeStyle = isProfil ? '#FACC15' : '#0052A3';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (isProfil) {
            ctx.moveTo(-8, -44);
            ctx.lineTo(-22, -44);
          } else {
            ctx.moveTo(-10, -44);
            ctx.lineTo(-22, -52);
            ctx.moveTo(10, -44);
            ctx.lineTo(22, -52);
          }
          ctx.stroke();
          // Tête + képi
          ctx.fillStyle = '#6D4C41';
          ctx.beginPath();
          ctx.arc(0, -56, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#062A52';
          ctx.fillRect(-9, -65, 18, 6);
          ctx.fillRect(-6, -69, 12, 5);
          ctx.restore();
        }

        const sign = ev.sign_id ? signsById.get(ev.sign_id) : undefined;
        const cyclePos = lightTimer % 12;
        const liveLight: 'rouge' | 'vert' | 'jaune' =
          cyclePos < 5 ? 'rouge' : cyclePos < 10 ? 'vert' : 'jaune';
        const renderEv = ev.type === 'feu' ? { ...ev, feu_couleur: liveLight } : ev;
        drawRoadsideSign(ctx, sign, renderEv, cx + roadW * 0.62, y, scale);
      }

      const bounce =
        (speedKmh > 2 && !isPaused ? Math.sin(now * 0.018) * (speedKmh / 65) : 0) + bumpOffset;

      if (viewRef.current === 'cockpit') {
        drawCockpitOverlay(
          ctx,
          w,
          h,
          speedKmh,
          steerAngle + bumpRoll * 2.5,
          ctrl.blinker,
          roadOffset,
          bounce
        );
      } else {
        drawRearCar(ctx, w, h, steerAngle + bumpRoll, ctrl.brake, ctrl.blinker, bounce);
      }

      if (now - lastHudPush > 100) {
        lastHudPush = now;
        let activeEvent: ScenarioEvent | null = null;
        let upcomingDistanceM: number | null = null;
        for (const ev of scenario.evenements) {
          if (!evaluated.has(ev.id) && ev.declencheur_m >= distanceM - 12) {
            activeEvent = ev;
            upcomingDistanceM = Math.max(0, Math.round(ev.declencheur_m - distanceM));
            break;
          }
        }
        hudCbRef.current({
          speedKmh: Math.round(speedKmh),
          distanceM: Math.min(scenario.longueur_m, Math.round(distanceM)),
          totalM: scenario.longueur_m,
          lane: lanePos < 0 ? 'gauche' : 'droite',
          blinker: ctrl.blinker,
          steerAngle,
          activeEvent,
          upcomingDistanceM,
        });
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      engineSound.stop();
    };
  }, [scenario, signsById, controlsRef, priorityPauseRef]);

  return <canvas ref={canvasRef} className="block w-full h-full touch-none select-none" />;
}
