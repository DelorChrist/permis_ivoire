import * as THREE from 'three';
import type { Sign } from '../content/schemas';

/**
 * Generates a crisp high-resolution CanvasTexture for a 3D roadside sign
 * so every sign displays its real booklet pictogram in WebGL.
 */
export function createSignTexture(sign: Sign | undefined): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const id = sign?.id ?? '';

  if (id === 'zone-30-debut' || id === 'zone-30-fin') {
    const isFin = id === 'zone-30-fin';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(18, 12, 220, 232);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 12, 220, 232);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 32px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isFin ? 'FIN DE ZONE' : 'ZONE', cx, 50);

    ctx.beginPath();
    ctx.arc(cx, 152, 68, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = isFin ? '#64748B' : '#D91E2A';
    ctx.lineWidth = 18;
    ctx.stroke();

    ctx.fillStyle = isFin ? '#64748B' : '#0F172A';
    ctx.font = '800 72px "Barlow Condensed", sans-serif';
    ctx.fillText('30', cx, 156);

    if (isFin) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(34, 228);
      ctx.lineTo(222, 28);
      ctx.stroke();
    }
  } else if (sign?.forme === 'triangle') {
    const isYellow = sign.couleurs.includes('jaune');
    ctx.beginPath();
    ctx.moveTo(cx, 22);
    ctx.lineTo(234, 224);
    ctx.lineTo(22, 224);
    ctx.closePath();
    ctx.fillStyle = isYellow ? '#FFC72C' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#D91E2A';
    ctx.lineWidth = 24;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#0F172A';
    if (id.includes('virage-droite')) {
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(108, 194);
      ctx.quadraticCurveTo(108, 134, 162, 134);
      ctx.stroke();
    } else if (id.includes('cassis')) {
      ctx.beginPath();
      ctx.moveTo(64, 196);
      ctx.quadraticCurveTo(96, 136, cx, 174);
      ctx.quadraticCurveTo(160, 136, 192, 196);
      ctx.fill();
    } else if (id.includes('travaux')) {
      ctx.beginPath();
      ctx.arc(118, 132, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(108, 148, 22, 42);
      ctx.beginPath();
      ctx.moveTo(138, 198);
      ctx.lineTo(188, 198);
      ctx.lineTo(166, 160);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.font = '800 96px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', cx, 160);
    }
  } else if (sign?.forme === 'octogone') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = cx + Math.cos(a) * 112;
      const py = cy + Math.sin(a) * 112;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#D91E2A';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 72px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', cx, cy + 4);
  } else if (sign?.forme === 'rond') {
    const isBlue = sign.couleurs[0] === 'bleu';
    const isFin = sign.categorie === 'fin_interdiction';
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.fillStyle = isBlue ? '#0052A3' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = isFin ? '#0F172A' : isBlue ? (id.startsWith('stat-') ? '#D91E2A' : '#FFFFFF') : '#D91E2A';
    ctx.lineWidth = 26;
    ctx.stroke();

    if (id === 'interd-sens-interdit') {
      ctx.beginPath();
      ctx.arc(cx, cy, 108, 0, Math.PI * 2);
      ctx.fillStyle = '#D91E2A';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(48, cy - 22, 160, 44);
    } else if (id === 'stat-arret-et-stat-interdits') {
      ctx.strokeStyle = '#D91E2A';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(58, 58);
      ctx.lineTo(198, 198);
      ctx.moveTo(198, 58);
      ctx.lineTo(58, 198);
      ctx.stroke();
    } else if (id.startsWith('stat-')) {
      ctx.strokeStyle = '#D91E2A';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(58, 58);
      ctx.lineTo(198, 198);
      ctx.stroke();
    } else if (isFin) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(60, 196);
      ctx.lineTo(196, 60);
      ctx.stroke();
    } else if (id === 'interd-depasser') {
      ctx.fillStyle = '#D91E2A';
      ctx.fillRect(66, 106, 48, 44);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(142, 106, 48, 44);
    } else if (id === 'oblig-giratoire') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const startA = (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 56, startA + 0.25, startA + 1.65);
        ctx.stroke();
      }
    } else if (id === 'oblig-contournement-gauche' || id === 'oblig-gauche') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(176, 80);
      ctx.lineTo(88, 168);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(74, 182);
      ctx.lineTo(126, 182);
      ctx.lineTo(74, 130);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else if (id.startsWith('oblig-')) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, 186);
      ctx.lineTo(cx, 82);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, 58);
      ctx.lineTo(cx - 34, 104);
      ctx.lineTo(cx + 34, 104);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else {
      ctx.fillStyle = isBlue ? '#FFFFFF' : '#0F172A';
      ctx.font = '800 84px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fallback = sign.nom.replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase() || '!';
      const txt =
        sign.visuel?.label ?? (id.includes('30') ? '30' : id.includes('50') ? '50' : fallback);
      ctx.fillText(txt.slice(0, 4), cx, cy + 4);
    }
  } else if (sign?.forme === 'losange') {
    ctx.beginPath();
    ctx.moveTo(cx, 18);
    ctx.lineTo(238, cy);
    ctx.lineTo(cx, 238);
    ctx.lineTo(18, cy);
    ctx.closePath();
    ctx.fillStyle = '#FFC72C';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 18;
    ctx.stroke();
  } else {
    // Carré bleu d'indication avec vrai pictogramme
    ctx.fillStyle = '#0052A3';
    ctx.fillRect(14, 14, 228, 228);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 14;
    ctx.strokeRect(22, 22, 212, 212);

    if (id === 'ind-ralentisseur') {
      ctx.beginPath();
      ctx.moveTo(cx, 48);
      ctx.lineTo(206, 200);
      ctx.lineTo(50, 200);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(76, 192);
      ctx.quadraticCurveTo(cx, 128, 180, 192);
      ctx.closePath();
      ctx.fill();
    } else if (id === 'ind-passage-pieton') {
      ctx.beginPath();
      ctx.moveTo(cx, 48);
      ctx.lineTo(206, 200);
      ctx.lineTo(50, 200);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(cx, 114, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(114, 128, 28, 42);
      for (let k = -2; k <= 2; k++) {
        ctx.fillRect(cx + k * 24 - 7, 178, 14, 16);
      }
    } else if (id === 'ind-autoroute-entree' || id === 'ind-autoroute-fin') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(72, 118, 112, 18);
      ctx.beginPath();
      ctx.moveTo(82, 196);
      ctx.lineTo(108, 60);
      ctx.lineTo(122, 60);
      ctx.lineTo(102, 196);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(174, 196);
      ctx.lineTo(148, 60);
      ctx.lineTo(134, 60);
      ctx.lineTo(154, 196);
      ctx.closePath();
      ctx.fill();
      if (id === 'ind-autoroute-fin') {
        ctx.strokeStyle = '#D91E2A';
        ctx.lineWidth = 20;
        ctx.beginPath();
        ctx.moveTo(46, 210);
        ctx.lineTo(210, 46);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 108px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sign?.visuel?.label?.slice(0, 3) ?? 'i', cx, cy + 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
