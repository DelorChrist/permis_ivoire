import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Scenario, ScenarioEvent, Sign } from '../content/schemas';
import { evaluateEvent, type TelemetrySnapshot } from './rules/evaluateEvent';
import { createSignTexture } from './threeSignTexture';
import { EngineSound, playCrashSound, playSpeedBump } from '../utils/sound';

export type CameraView = 'cockpit' | 'chase';

export interface DriveControlsRef {
  accel: boolean;
  brake: boolean;
  reverse: boolean;
  revving: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  blinker: 'none' | 'gauche' | 'droite';
  engineStarted: boolean;
  paused: boolean;
}

export interface HudSnapshot {
  speedKmh: number;
  distanceM: number;
  totalM: number;
  lane: 'gauche' | 'droite';
  blinker: 'none' | 'gauche' | 'droite';
  steerAngle: number;
  gear: 'N' | 'D' | 'R';
  activeEvent: ScenarioEvent | null;
  upcomingDistanceM: number | null;
}

interface ThreeDrivingSceneProps {
  scenario: Scenario;
  signsById: Map<string, Sign>;
  view: CameraView;
  controlsRef: React.MutableRefObject<DriveControlsRef>;
  priorityPauseRef: React.MutableRefObject<boolean>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onEventResult: (res: { event: ScenarioEvent; passed: boolean; message: string }) => void;
  onCrash: (message: string) => void;
  onWarning: (message: string) => void;
  onBlinkerViolation?: (message: string, direction: 'gauche' | 'droite') => void;
  onBlinkerGood?: (message: string) => void;
  onTurnComplete?: () => void;
  onPriorityTrigger: (event: ScenarioEvent) => void;
  onComplete: () => void;
}

const BLOCK = 88; // Distance centre à centre entre deux avenues perpendiculaires (m)
const ROAD_HALF = 4.8; // Demi-largeur de la chaussée (9,6 m au total)
const DRIVE_LIMIT = 4.1; // Limite praticable avant trottoir / immeuble

function signedMod(v: number, m: number): number {
  return ((((v + m / 2) % m) + m) % m) - m / 2;
}

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function snapToCardinal(yaw: number): number {
  const step = Math.PI / 2;
  return Math.round(yaw / step) * step;
}

function makeRoadSegmentTexture(repeatLen: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2B3139';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 35 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(18, 0, 12, 512);
  ctx.fillRect(482, 0, 12, 512);
  ctx.fillRect(250, 40, 12, 160);
  ctx.fillRect(250, 296, 12, 160);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, repeatLen);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBuildingTexture(baseColor: string, accentColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 430, 256, 18);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(18, 448, 220, 64);

  for (let y = 26; y < 400; y += 52) {
    for (let x = 22; x < 230; x += 56) {
      ctx.fillStyle = (x + y) % 3 === 0 ? '#FEF3C7' : '#243B53';
      ctx.fillRect(x, y, 38, 34);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 2, y + 2, 14, 30);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 160, 48);
  ctx.fillStyle = '#FD8402';
  ctx.fillRect(0, 0, 20, 48);
  ctx.fillStyle = '#009940';
  ctx.fillRect(140, 0, 20, 48);
  ctx.fillStyle = '#062A52';
  ctx.font = '800 28px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CI 225', 80, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWheel(): THREE.Group {
  const g = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  g.add(tire);

  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.26, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.25,
  });
  g.add(new THREE.Mesh(rimGeo, rimMat));
  return g;
}

function buildSedan(bodyColor = 0xf8fafc, isPlayer = false) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: 0.35,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.7,
    roughness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.56, 4.3), bodyMat);
  lower.position.set(0, 0.58, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  chassis.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 2.2), bodyMat);
  cabin.position.set(0, 1.12, 0.12);
  cabin.castShadow = true;
  chassis.add(cabin);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 2.26), glassMat);
  glass.position.set(0, 1.1, 0.12);
  chassis.add(glass);

  for (const s of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), bodyMat);
    mirror.position.set(s * 1.02, 0.94, -0.65);
    chassis.add(mirror);
  }

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-0.92, 0.36, -1.28);
  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(0.92, 0.36, -1.28);

  const flWheel = buildWheel();
  const frWheel = buildWheel();
  const rlWheel = buildWheel();
  const rrWheel = buildWheel();
  rlWheel.position.set(-0.92, 0.36, 1.28);
  rrWheel.position.set(0.92, 0.36, 1.28);

  frontLeftPivot.add(flWheel);
  frontRightPivot.add(frWheel);
  root.add(frontLeftPivot, frontRightPivot, rlWheel, rrWheel);

  let brakeMat: THREE.MeshStandardMaterial | null = null;
  let blinkLeftMat: THREE.MeshStandardMaterial | null = null;
  let blinkRightMat: THREE.MeshStandardMaterial | null = null;

  if (isPlayer) {
    const spoiler = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.08, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x062a52, roughness: 0.4 })
    );
    spoiler.position.set(0, 0.89, 2.08);
    chassis.add(spoiler);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.06, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xfd8402 })
    );
    accent.position.set(0, 0.72, 2.16);
    chassis.add(accent);

    brakeMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xff1e2d,
      emissiveIntensity: 0.3,
      roughness: 0.2,
    });
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.05), brakeMat);
      tl.position.set(s * 0.68, 0.72, 2.16);
      chassis.add(tl);
    }

    blinkLeftMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0xfacc15,
      emissiveIntensity: 0,
    });
    blinkRightMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0xfacc15,
      emissiveIntensity: 0,
    });
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.05), blinkLeftMat);
    bl.position.set(-0.74, 0.56, 2.16);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.05), blinkRightMat);
    br.position.set(0.74, 0.56, 2.16);
    chassis.add(bl, br);

    const diff = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 0.12), trimMat);
    diff.position.set(0, 0.36, 2.12);
    chassis.add(diff);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.18),
      new THREE.MeshBasicMaterial({ map: makePlateTexture() })
    );
    plate.position.set(0, 0.54, 2.17);
    chassis.add(plate);
  }

  return {
    root,
    chassis,
    frontLeftPivot,
    frontRightPivot,
    wheels: [flWheel, frWheel, rlWheel, rrWheel],
    brakeMat,
    blinkLeftMat,
    blinkRightMat,
  };
}

function buildHuman(vestColor: number, isOfficer = false, isProfil = false) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.65 });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.78, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.78, 0);
  const legGeo = new THREE.BoxGeometry(0.18, 0.78, 0.2);
  const ll = new THREE.Mesh(legGeo, pantsMat);
  ll.position.y = -0.39;
  ll.castShadow = true;
  const rl = new THREE.Mesh(legGeo, pantsMat);
  rl.position.y = -0.39;
  rl.castShadow = true;
  leftLeg.add(ll);
  rightLeg.add(rl);
  g.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.26), vestMat);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  g.add(torso);

  if (isOfficer) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.08, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    stripe.position.set(0, 1.05, 0);
    g.add(stripe);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.38, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.38, 0);
  const armGeo = new THREE.BoxGeometry(0.14, 0.58, 0.16);
  const la = new THREE.Mesh(armGeo, skinMat);
  la.position.y = -0.26;
  const ra = new THREE.Mesh(armGeo, skinMat);
  ra.position.y = -0.26;
  leftArm.add(la);
  rightArm.add(ra);
  if (isOfficer) {
    if (isProfil) {
      leftArm.rotation.z = Math.PI / 2;
    } else {
      leftArm.rotation.z = Math.PI * 0.72;
      rightArm.rotation.z = -Math.PI * 0.72;
    }
  }
  g.add(leftArm, rightArm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), skinMat);
  head.position.set(0, 1.66, 0);
  head.castShadow = true;
  g.add(head);

  if (isOfficer) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: 0x062a52 })
    );
    cap.position.set(0, 1.84, 0);
    g.add(cap);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x18181b })
    );
    hair.position.set(0, 1.68, 0);
    g.add(hair);
  }

  return { group: g, leftLeg, rightLeg, leftArm, rightArm };
}

function buildPalmTree(): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 })
  );
  trunk.position.y = 2.6;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 5), leafMat);
    leaf.position.set(Math.cos(angle) * 1.15, 5.2, Math.sin(angle) * 1.15);
    leaf.rotation.z = Math.PI / 2.2;
    leaf.rotation.y = -angle;
    g.add(leaf);
  }
  return g;
}

export function ThreeDrivingScene({
  scenario,
  signsById,
  view,
  controlsRef,
  priorityPauseRef,
  onHudUpdate,
  onEventResult,
  onCrash,
  onWarning,
  onBlinkerViolation,
  onBlinkerGood,
  onTurnComplete,
  onPriorityTrigger,
  onComplete,
}: ThreeDrivingSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const viewRef = useRef(view);
  viewRef.current = view;
  const hudCbRef = useRef(onHudUpdate);
  hudCbRef.current = onHudUpdate;
  const eventCbRef = useRef(onEventResult);
  eventCbRef.current = onEventResult;
  const crashCbRef = useRef(onCrash);
  crashCbRef.current = onCrash;
  const warnCbRef = useRef(onWarning);
  warnCbRef.current = onWarning;
  const blinkerViolationCbRef = useRef(onBlinkerViolation);
  blinkerViolationCbRef.current = onBlinkerViolation;
  const blinkerGoodCbRef = useRef(onBlinkerGood);
  blinkerGoodCbRef.current = onBlinkerGood;
  const turnCompleteCbRef = useRef(onTurnComplete);
  turnCompleteCbRef.current = onTurnComplete;
  const prioCbRef = useRef(onPriorityTrigger);
  prioCbRef.current = onPriorityTrigger;
  const completeCbRef = useRef(onComplete);
  completeCbRef.current = onComplete;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8ec5ea);
    scene.fog = new THREE.FogExp2(0xd8ecfa, 0.0085);

    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 260);

    // Lumières réalistes
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x64748b, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e6, 1.85);
    sun.position.set(28, 48, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    sun.shadow.camera.left = -36;
    sun.shadow.camera.right = 36;
    sun.shadow.camera.top = 36;
    sun.shadow.camera.bottom = -36;
    scene.add(sun);
    scene.add(sun.target);

    // Sol urbain continu 360° qui suit le joueur
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 520),
      new THREE.MeshStandardMaterial({ color: 0x9aa5b1, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    // Matériaux partagés pour la grille urbaine 3D réelle (60 fps fluides)
    const armLen = BLOCK - ROAD_HALF * 2; // 78.4 m entre deux carrefours
    const roadTexNS = makeRoadSegmentTexture(5);
    const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.88 });
    const asphaltPlainMat = new THREE.MeshStandardMaterial({ color: 0x2b3139, roughness: 0.9 });
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.9 });
    const zebraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
    const stopSignTex = createSignTexture({
      id: 'prio-stop',
      categorie: 'intersection_priorite',
      nom: 'STOP',
      signification: 'Arrêt obligatoire',
      forme: 'octogone',
      couleurs: ['rouge', 'blanc'],
      regle: 'Marquer un temps d’arrêt.',
      page_livret: 1,
      image: '',
      statut: 'ok',
      note_verification: null,
    });
    const stopPlateMat = new THREE.MeshBasicMaterial({
      map: stopSignTex,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const stopPlateGeo = new THREE.PlaneGeometry(0.95, 0.95);

    const facades = ['#E2E8F0', '#F1ECE1', '#DCE6F0', '#EFEBE2'];
    const awnings = ['#FD8402', '#0052A3', '#009940', '#D91E2A'];
    const buildingMats = facades.map(
      (f, idx) =>
        new THREE.MeshStandardMaterial({
          map: makeBuildingTexture(f, awnings[idx]),
          roughness: 0.72,
        })
    );

    const armGeo = new THREE.PlaneGeometry(ROAD_HALF * 2, armLen);
    const interGeo = new THREE.PlaneGeometry(ROAD_HALF * 2 + 0.4, ROAD_HALF * 2 + 0.4);
    const blockBaseGeo = new THREE.BoxGeometry(armLen, 0.16, armLen);
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 6.0, 6);
    const stopPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6);

    // Construit une tuile de ville 88×88 m :
    // - 1 carrefour à (0,0) avec 4 passages piétons
    // - 1 avenue Nord-Sud (z ∈ [4.8, 83.2])
    // - 1 avenue Est-Ouest (x ∈ [4.8, 83.2])
    // - 1 îlot urbain complet (x ∈ [4.8, 83.2], z ∈ [4.8, 83.2]) avec immeubles, palmiers, lampadaires
    function buildCityTile(seed: number): THREE.Group {
      const tile = new THREE.Group();

      // Carrefour central (0, 0)
      const inter = new THREE.Mesh(interGeo, asphaltPlainMat);
      inter.rotation.x = -Math.PI / 2;
      inter.position.y = 0.01;
      inter.receiveShadow = true;
      tile.add(inter);

      // 4 passages cloutés aux abords du carrefour
      for (const s of [-1, 1]) {
        for (let k = -3; k <= 3; k++) {
          const zN = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 2.4), zebraMat);
          zN.position.set(k * 1.15, 0.02, s * 6.4);
          tile.add(zN);
          const zE = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 0.62), zebraMat);
          zE.position.set(s * 6.4, 0.02, k * 1.15);
          tile.add(zE);
        }
      }

      // Avenue Sud (+Z)
      const roadS = new THREE.Mesh(armGeo, roadMatNS);
      roadS.rotation.x = -Math.PI / 2;
      roadS.position.set(0, 0.005, BLOCK / 2);
      roadS.receiveShadow = true;
      tile.add(roadS);

      // Avenue Est (+X)
      const roadE = new THREE.Mesh(armGeo, roadMatNS);
      roadE.rotation.x = -Math.PI / 2;
      roadE.rotation.z = Math.PI / 2;
      roadE.position.set(BLOCK / 2, 0.005, 0);
      roadE.receiveShadow = true;
      tile.add(roadE);

      // Îlot urbain surélevé (trottoir + immeubles strictement à l'intérieur : jamais sur la route !)
      const blockBase = new THREE.Mesh(blockBaseGeo, sidewalkMat);
      blockBase.position.set(BLOCK / 2, 0.08, BLOCK / 2);
      blockBase.receiveShadow = true;
      tile.add(blockBase);

      // Immeubles le long des 4 façades de l'îlot (en retrait d'au moins 10 m des axes routiers)
      const spots: Array<[number, number, number, number, number]> = [
        [17, 17, 13, 13, 10 + (seed % 7)],
        [44, 17, 18, 12, 12 + ((seed + 2) % 8)],
        [71, 17, 13, 13, 9 + ((seed + 3) % 7)],
        [17, 44, 12, 18, 13 + ((seed + 1) % 7)],
        [71, 44, 12, 18, 11 + ((seed + 4) % 8)],
        [17, 71, 13, 13, 10 + ((seed + 5) % 6)],
        [44, 71, 18, 12, 14 + ((seed + 2) % 7)],
        [71, 71, 13, 13, 11 + ((seed + 6) % 6)],
      ];
      spots.forEach(([bx, bz, bw, bd, bh], idx) => {
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          buildingMats[(seed + idx) % buildingMats.length]
        );
        b.position.set(bx, bh / 2 + 0.16, bz);
        b.castShadow = true;
        b.receiveShadow = true;
        tile.add(b);
      });

      // Palmiers sur les trottoirs de l'îlot
      const palmSpots: Array<[number, number]> = [
        [8.2, 24],
        [8.2, 64],
        [24, 8.2],
        [64, 8.2],
      ];
      for (const [px, pz] of palmSpots) {
        const p = buildPalmTree();
        p.position.set(px, 0.16, pz);
        tile.add(p);
      }

      // Lampadaires aux coins
      for (const [lx, lz] of [
        [6.4, 11],
        [11, 6.4],
        [6.4, 77],
        [77, 6.4],
      ]) {
        const lp = new THREE.Mesh(poleGeo, poleMat);
        lp.position.set(lx, 3.0, lz);
        tile.add(lp);
      }

      // Panneau STOP lisible aux angles du carrefour (sur trottoir, hors chaussée)
      const sp = new THREE.Mesh(stopPoleGeo, poleMat);
      sp.position.set(6.0, 1.15, 6.0);
      const sd = new THREE.Mesh(stopPlateGeo, stopPlateMat);
      sd.position.set(6.0, 2.35, 6.06);
      tile.add(sp, sd);

      return tile;
    }

    // Grille 4×4 de tuiles de ville (352 × 352 m autour du joueur, 0 couture, 0 vide à 360°)
    const tiles: Array<{ group: THREE.Group; dx: number; dz: number }> = [];
    let seedIdx = 0;
    for (let dx = -2; dx <= 1; dx++) {
      for (let dz = -2; dz <= 1; dz++) {
        const g = buildCityTile(seedIdx++);
        scene.add(g);
        tiles.push({ group: g, dx, dz });
      }
    }

    // Circulation ambiante 3D réelle sur la grille (axes Nord-Sud ET Est-Ouest !)
    interface TrafficCar {
      car: ReturnType<typeof buildSedan>;
      axis: 'z' | 'x';
      dir: 1 | -1;
      roadCoord: number;
      posAlong: number;
      speedMps: number;
      cruiseSpeedMps: number;
    }

    const trafficDefs: Array<{
      color: number;
      axis: 'z' | 'x';
      dir: 1 | -1;
      roadCoord: number;
      posAlong: number;
      speed: number;
    }> = [
      { color: 0x0052a3, axis: 'z', dir: -1, roadCoord: 0, posAlong: -45, speed: 7.5 },
      { color: 0xd91e2a, axis: 'z', dir: 1, roadCoord: 0, posAlong: -110, speed: 9.5 },
      { color: 0xfacc15, axis: 'z', dir: -1, roadCoord: 0, posAlong: -135, speed: 6.8 },
      { color: 0x009940, axis: 'z', dir: 1, roadCoord: 88, posAlong: -55, speed: 8.5 },
      { color: 0xfd8402, axis: 'x', dir: 1, roadCoord: -88, posAlong: -35, speed: 7.8 },
      { color: 0x3b82f6, axis: 'x', dir: -1, roadCoord: -88, posAlong: 45, speed: 8.2 },
      { color: 0xef4444, axis: 'x', dir: 1, roadCoord: 0, posAlong: 38, speed: 7.2 },
      { color: 0x10b981, axis: 'x', dir: -1, roadCoord: -176, posAlong: -20, speed: 8.8 },
    ];

    const ambientTraffic: TrafficCar[] = trafficDefs.map((d) => {
      const car = buildSedan(d.color, false);
      scene.add(car.root);
      return {
        car,
        axis: d.axis,
        dir: d.dir,
        roadCoord: d.roadCoord,
        posAlong: d.posAlong,
        speedMps: d.speed,
        cruiseSpeedMps: d.speed,
      };
    });

    function getTrafficWorldPos(tc: TrafficCar): { x: number; z: number; rotY: number } {
      if (tc.axis === 'z') {
        // dir = -1 (Nord/-Z) -> voie droite +2.2, rotY = 0
        // dir = +1 (Sud/+Z) -> voie droite -2.2, rotY = PI
        return {
          x: tc.roadCoord + (tc.dir === -1 ? 2.2 : -2.2),
          z: tc.posAlong,
          rotY: tc.dir === -1 ? 0 : Math.PI,
        };
      }
      // axis === 'x':
      // dir = +1 (Est/+X) -> voie droite +2.2, rotY = -PI/2
      // dir = -1 (Ouest/-X) -> voie droite -2.2, rotY = +PI/2
      return {
        x: tc.posAlong,
        z: tc.roadCoord + (tc.dir === 1 ? 2.2 : -2.2),
        rotY: tc.dir === 1 ? -Math.PI / 2 : Math.PI / 2,
      };
    }

    // Voiture 3D du joueur
    const player = buildSedan(0xf8fafc, true);
    scene.add(player.root);

    // Volant & tableau de bord 3D (vue Intérieur)
    const cockpitGroup = new THREE.Group();
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.36, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.8 })
    );
    dash.position.set(0, 0.82, -0.58);
    cockpitGroup.add(dash);

    const steeringWheel = new THREE.Group();
    steeringWheel.position.set(0, 0.9, -0.35);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.028, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 })
    );
    const topMark = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.06, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xfd8402 })
    );
    topMark.position.y = 0.24;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.038, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x334155 })
    );
    steeringWheel.add(rim, topMark, spoke);
    cockpitGroup.add(steeringWheel);
    player.root.add(cockpitGroup);

    // Événements du scénario projetés sur l'avenue réelle devant le joueur
    interface EventVisual {
      event: ScenarioEvent;
      group: THREE.Group;
      placed: boolean;
      worldX: number;
      worldZ: number;
      worldYaw: number;
      signLocalX: number | null;
      lightMeshes?: {
        red: THREE.MeshStandardMaterial;
        yellow: THREE.MeshStandardMaterial;
        green: THREE.MeshStandardMaterial;
      };
      pedestrian?: ReturnType<typeof buildHuman>;
      agent?: ReturnType<typeof buildHuman>;
      leftCar?: ReturnType<typeof buildSedan>;
      rightCar?: ReturnType<typeof buildSedan>;
      pedProgress: number;
      carProgress: number;
    }

    const eventVisuals: EventVisual[] = [];
    for (const ev of scenario.evenements) {
      const grp = new THREE.Group();
      grp.visible = false;
      const evVis: EventVisual = {
        event: ev,
        group: grp,
        placed: false,
        worldX: 0,
        worldZ: -1000,
        worldYaw: 0,
        signLocalX: null,
        pedProgress: 0,
        carProgress: 0,
      };

      const sign = ev.sign_id ? signsById.get(ev.sign_id) : undefined;
      if (sign && ev.type !== 'feu') {
        const signX = 5.45;
        evVis.signLocalX = signX;
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 2.8, 8),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4 })
        );
        post.position.set(signX, 1.4, 0);
        post.castShadow = true;
        grp.add(post);

        const tex = createSignTexture(sign);
        const plateMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), plateMat);
        plate.position.set(signX, 2.75, 0.06);
        grp.add(plate);

        const backPlate = new THREE.Mesh(
          new THREE.PlaneGeometry(1.5, 1.5),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
        );
        backPlate.position.set(signX, 2.75, -0.02);
        backPlate.rotation.y = Math.PI;
        grp.add(backPlate);
      }

      if (ev.type === 'feu') {
        evVis.signLocalX = 5.45;
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.1, 4.6, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155 })
        );
        pole.position.set(5.45, 2.3, 0);
        grp.add(pole);

        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 1.75, 0.45),
          new THREE.MeshStandardMaterial({ color: 0x0f172a })
        );
        box.position.set(5.45, 4.0, 0.15);
        grp.add(box);

        const red = new THREE.MeshStandardMaterial({
          color: 0x450a0a,
          emissive: 0xff1e2d,
          emissiveIntensity: 0.1,
        });
        const yellow = new THREE.MeshStandardMaterial({
          color: 0x422006,
          emissive: 0xfacc15,
          emissiveIntensity: 0.1,
        });
        const green = new THREE.MeshStandardMaterial({
          color: 0x052e16,
          emissive: 0x10b981,
          emissiveIntensity: 0.1,
        });
        const lGeo = new THREE.SphereGeometry(0.18, 12, 12);
        const rM = new THREE.Mesh(lGeo, red);
        rM.position.set(5.45, 4.52, 0.38);
        const yM = new THREE.Mesh(lGeo, yellow);
        yM.position.set(5.45, 4.0, 0.38);
        const gM = new THREE.Mesh(lGeo, green);
        gM.position.set(5.45, 3.48, 0.38);
        grp.add(rM, yM, gM);
        evVis.lightMeshes = { red, yellow, green };
      }

      if (ev.sign_id === 'oblig-giratoire') {
        const island = new THREE.Mesh(
          new THREE.CylinderGeometry(3.2, 3.5, 0.28, 24),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 })
        );
        island.position.set(0, 0.14, 0);
        grp.add(island);
        const curb = new THREE.Mesh(
          new THREE.TorusGeometry(3.35, 0.18, 8, 28),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
        );
        curb.rotation.x = Math.PI / 2;
        curb.position.set(0, 0.16, 0);
        grp.add(curb);
      }

      if (ev.sign_id === 'ind-ralentisseur' || ev.sign_id === 'danger-cassis') {
        const bump = new THREE.Mesh(
          new THREE.BoxGeometry(9.2, 0.22, 1.5),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 })
        );
        bump.position.set(0, 0.11, 0);
        grp.add(bump);
      }

      if (ev.sign_id === 'danger-pieton' || ev.sign_id === 'danger-enfants') {
        for (let s = -3; s <= 3; s++) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.02, 2.8), zebraMat);
          stripe.position.set(s * 1.2, 0.02, 0);
          grp.add(stripe);
        }
        const ped = buildHuman(ev.sign_id === 'danger-enfants' ? 0xfd8402 : 0x2563eb, false);
        ped.group.position.set(-5.8, 0, 0);
        ped.group.rotation.y = Math.PI / 2;
        grp.add(ped.group);
        evVis.pedestrian = ped;
      }

      if (ev.type === 'priorite') {
        const lc = buildSedan(0x0052a3, false);
        lc.root.position.set(-16, 0, -1.8);
        lc.root.rotation.y = -Math.PI / 2;
        grp.add(lc.root);
        evVis.leftCar = lc;

        const rc = buildSedan(0xd91e2a, false);
        rc.root.position.set(16, 0, 1.8);
        rc.root.rotation.y = Math.PI / 2;
        grp.add(rc.root);
        evVis.rightCar = rc;
      }

      if (ev.type === 'agent') {
        const officer = buildHuman(
          ev.agent_position === 'profil' ? 0xfacc15 : 0x0052a3,
          true,
          ev.agent_position === 'profil'
        );
        officer.group.position.set(0, 0, 0);
        grp.add(officer.group);
        evVis.agent = officer;
      }

      scene.add(grp);
      eventVisuals.push(evVis);
    }

    // Redimensionnement réactif
    const resize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 420;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Moteur sonore réaliste
    const engineSound = new EngineSound();
    const unlockAudio = () => engineSound.start();
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    // Pause propre si onglet masqué
    const onVisibility = () => {
      if (document.hidden) engineSound.update(0, false, false, false);
    };
    document.addEventListener('visibilitychange', onVisibility);

    // État physique réel de la voiture dans le monde 3D (x, z, yaw)
    let playerX = 2.1;
    let playerZ = -28;
    let playerYaw = 0; // 0 = Nord (-Z), -PI/2 = Est (+X), +PI/2 = Ouest (-X), PI = Sud (+Z)
    let speedKmh = 0;
    let distanceM = 0;
    let steerAngle = 0;
    let wheelSpin = 0;
    let pedPhase = 0;
    let lightTimer = 0;
    let brakeHoldAtZero = 0;
    let bumpOffset = 0;
    let bumpVel = 0;
    let crashShake = 0;
    let crashCooldown = 0;
    let rolloverTimer = 0;
    let rolloverAngle = 0;
    let lastHudEmit = 0;
    let finished = false;
    let lastTime = performance.now();
    let rafId = 0;

    // Suivi de la règle du clignotant UNIQUEMENT aux carrefours
    let roadEntryHeading = 0;
    let evaluatedInterKey: string | null = null;
    let intersectionBlinkerCooldown = 0;

    const evaluated = new Set<string>();
    const triggeredPriority = new Set<string>();
    const bumpedEvents = new Set<string>();
    const activeWindows = new Map<string, { minSpeed: number; maxSpeed: number; stopped: boolean }>();

    function triggerCrash(msg: string) {
      if (crashCooldown > 0) return;
      crashCooldown = 1.8;
      crashShake = 1.0;
      playCrashSound();
      crashCbRef.current(msg);
    }

    function placeEventAhead(evVis: EventVisual, aheadM: number) {
      const cardYaw = snapToCardinal(playerYaw);
      const fwdX = -Math.sin(cardYaw);
      const fwdZ = -Math.cos(cardYaw);
      // Aligne le centre de l'événement sur l'axe exact de l'avenue actuelle
      const onNS = Math.abs(fwdZ) > 0.5;
      const roadCenterX = onNS ? Math.round(playerX / BLOCK) * BLOCK : playerX;
      const roadCenterZ = onNS ? playerZ : Math.round(playerZ / BLOCK) * BLOCK;

      evVis.worldX = roadCenterX + fwdX * aheadM;
      evVis.worldZ = roadCenterZ + fwdZ * aheadM;
      evVis.worldYaw = cardYaw;
      evVis.placed = true;
      evVis.group.position.set(evVis.worldX, 0, evVis.worldZ);
      evVis.group.rotation.y = cardYaw;
      evVis.group.visible = true;
    }

    const animate = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const ctrl = controlsRef.current;
      const isPaused = ctrl.paused || priorityPauseRef.current;
      const isLibre = scenario.id === 'libre';

      engineSound.update(
        isPaused || finished || !ctrl.engineStarted ? 0 : Math.abs(speedKmh),
        !isPaused && !finished && ctrl.engineStarted && (ctrl.accel || ctrl.revving),
        !isPaused && !finished && ctrl.engineStarted && ctrl.brake,
        !isPaused && !finished && ctrl.engineStarted
      );

      if (crashCooldown > 0) crashCooldown = Math.max(0, crashCooldown - dt);
      if (crashShake > 0) crashShake = Math.max(0, crashShake - dt * 2.4);
      if (intersectionBlinkerCooldown > 0) {
        intersectionBlinkerCooldown = Math.max(0, intersectionBlinkerCooldown - dt);
      }

      if (!isPaused && !finished) {
        if (rolloverTimer > 0) {
          rolloverTimer -= dt;
          rolloverAngle = Math.min(Math.PI, rolloverAngle + dt * 5.2);
          speedKmh = Math.max(0, speedKmh - 42 * dt);
          if (rolloverTimer <= 0) {
            rolloverAngle = 0;
            speedKmh = 0;
          }
        } else if (!ctrl.engineStarted) {
          speedKmh = 0;
        } else if (ctrl.accel && ctrl.brake) {
          brakeHoldAtZero = 0;
          speedKmh = Math.max(0, speedKmh - 55 * dt);
          if (speedKmh < 0.8) speedKmh = 0;
        } else if (ctrl.accel) {
          brakeHoldAtZero = 0;
          const accelRate = speedKmh < 20 ? 22 : 28;
          speedKmh = Math.min(90, speedKmh + accelRate * dt);
        } else if (ctrl.brake) {
          if (speedKmh > 0.6) {
            brakeHoldAtZero = 0;
            speedKmh = Math.max(0, speedKmh - 42 * dt);
          } else {
            brakeHoldAtZero += dt;
            if (brakeHoldAtZero >= 0.22) {
              speedKmh = Math.max(-22, speedKmh - 16 * dt);
            } else {
              speedKmh = 0;
            }
          }
        } else {
          brakeHoldAtZero = 0;
          if (speedKmh > 0.3) speedKmh = Math.max(0, speedKmh - 9 * dt);
          else if (speedKmh < -0.3) speedKmh = Math.min(0, speedKmh + 10 * dt);
          else speedKmh = 0;
        }

        const mps = (speedKmh * 1000) / 3600;
        const steerDir = (ctrl.steerRight ? 1 : 0) - (ctrl.steerLeft ? 1 : 0);
        const absSpd = Math.abs(speedKmh);

        // Direction 100 % libre et progressive (Ackermann) : JAMAIS bloquée, JAMAIS téléportée !
        if (steerDir !== 0) {
          steerAngle += (steerDir - steerAngle) * Math.min(1, dt * 6.5);
        } else {
          steerAngle += (0 - steerAngle) * Math.min(1, dt * 6.0);
        }

        if (absSpd > 0.4) {
          const reverseSign = speedKmh < 0 ? -1 : 1;
          // Rayon de braquage naturel (~6,5 m à basse vitesse, plus souple à haute vitesse)
          const turnRate = Math.min(1.65, 0.55 + Math.min(absSpd, 35) / 28);
          playerYaw -= steerAngle * reverseSign * turnRate * dt;
        }

        const fwdX = -Math.sin(playerYaw);
        const fwdZ = -Math.cos(playerYaw);
        const stepDist = mps * dt;
        playerX += fwdX * stepDist;
        playerZ += fwdZ * stepDist;

        if (stepDist > 0) distanceM += stepDist;
        wheelSpin += stepDist / 0.36;
        lightTimer += dt;
        pedPhase += dt * 5.8;

        // 1. COLLISION SOLIDE AVEC TROTTOIRS / IMMEUBLES (impossible de traverser une maison !)
        const rX = signedMod(playerX, BLOCK);
        const rZ = signedMod(playerZ, BLOCK);
        const outX = Math.abs(rX) - DRIVE_LIMIT;
        const outZ = Math.abs(rZ) - DRIVE_LIMIT;
        if (outX > 0 && outZ > 0) {
          // Coin arrondi doux au carrefour pour tourner naturellement sans accrocher
          const cornerRadius = 1.45;
          const cx = outX - cornerRadius;
          const cz = outZ - cornerRadius;
          if (cx > 0 || cz > 0) {
            if (outX < outZ) {
              playerX -= Math.sign(rX) * outX;
            } else {
              playerZ -= Math.sign(rZ) * outZ;
            }
            speedKmh *= 0.85;
          }
        }

        // 2. RÈGLE DU CLIGNOTANT : s'applique UNIQUEMENT quand on tourne à un carrefour !
        const rX2 = signedMod(playerX, BLOCK);
        const rZ2 = signedMod(playerZ, BLOCK);
        const inIntersection = Math.abs(rX2) < 9.5 && Math.abs(rZ2) < 9.5;
        if (!inIntersection) {
          roadEntryHeading = snapToCardinal(playerYaw);
          evaluatedInterKey = null;
        } else {
          const interKey = `${Math.round(playerX / BLOCK)},${Math.round(playerZ / BLOCK)}`;
          const deltaYaw = normalizeAngle(playerYaw - roadEntryHeading);
          if (
            Math.abs(deltaYaw) > 0.62 &&
            evaluatedInterKey !== interKey &&
            intersectionBlinkerCooldown <= 0
          ) {
            evaluatedInterKey = interKey;
            intersectionBlinkerCooldown = 3.5;
            const expectedBlinker: 'gauche' | 'droite' = deltaYaw > 0 ? 'gauche' : 'droite';
            if (ctrl.blinker !== expectedBlinker) {
              blinkerViolationCbRef.current?.(
                expectedBlinker === 'gauche'
                  ? 'Infraction au carrefour : tu as tourné à gauche sans clignotant (G) !'
                  : 'Infraction au carrefour : tu as tourné à droite sans clignotant (D) !',
                expectedBlinker
              );
            } else {
              blinkerGoodCbRef.current?.(
                expectedBlinker === 'gauche'
                  ? 'Bien : clignotant gauche activé avant de tourner au carrefour.'
                  : 'Bien : clignotant droit activé avant de tourner au carrefour.'
              );
            }
          }
          // Une fois le virage à 90° terminé sur la nouvelle rue, coupe le clignotant automatiquement
          if (Math.abs(deltaYaw) > 1.25) {
            roadEntryHeading = snapToCardinal(playerYaw);
            if (ctrl.blinker !== 'none') {
              ctrl.blinker = 'none';
              turnCompleteCbRef.current?.();
            }
          }
        }

        // 3. Mise à jour de la grille urbaine 4×4 autour du joueur (360° sans couture !)
        const baseIx = Math.floor(playerX / BLOCK);
        const baseIz = Math.floor(playerZ / BLOCK);
        for (const t of tiles) {
          t.group.position.set((baseIx + t.dx) * BLOCK, 0, (baseIz + t.dz) * BLOCK);
        }
        ground.position.set(playerX, -0.05, playerZ);
        sun.position.set(playerX + 28, 48, playerZ + 22);
        sun.target.position.set(playerX, 0, playerZ);

        // Cycle feux tricolores : 5s rouge → 5s vert → 2s jaune
        const cyclePos = lightTimer % 12;
        const liveLight: 'rouge' | 'vert' | 'jaune' =
          cyclePos < 5 ? 'rouge' : cyclePos < 10 ? 'vert' : 'jaune';

        // 4. CIRCULATION AMBIANTE 3D SUR LA GRILLE + COLLISIONS 100 % SOLIDES (même en tournant !)
        for (let i = 0; i < ambientTraffic.length; i++) {
          const tc = ambientTraffic[i];
          const wp = getTrafficWorldPos(tc);
          let desiredSpeed = tc.cruiseSpeedMps;

          // S'arrête si le joueur est juste devant sur sa trajectoire
          const relX = playerX - wp.x;
          const relZ = playerZ - wp.z;
          const forwardDist = tc.axis === 'z' ? relZ * tc.dir : relX * tc.dir;
          const lateralDist = tc.axis === 'z' ? Math.abs(relX) : Math.abs(relZ);
          if (forwardDist > 1.5 && forwardDist < 12 && lateralDist < 2.4) {
            desiredSpeed = 0;
          }

          // S'arrête si un autre véhicule IA est juste devant
          for (let j = 0; j < ambientTraffic.length; j++) {
            if (i === j) continue;
            const o = getTrafficWorldPos(ambientTraffic[j]);
            const dxo = o.x - wp.x;
            const dzo = o.z - wp.z;
            const fd = tc.axis === 'z' ? dzo * tc.dir : dxo * tc.dir;
            const ld = tc.axis === 'z' ? Math.abs(dxo) : Math.abs(dzo);
            if (fd > 1.5 && fd < 11 && ld < 2.2) {
              desiredSpeed = 0;
              break;
            }
          }

          tc.speedMps += (desiredSpeed - tc.speedMps) * Math.min(1, dt * 4.0);
          tc.posAlong += tc.dir * tc.speedMps * dt;

          // Recyclage discret loin du joueur sur les avenues actives
          const afterWp = getTrafficWorldPos(tc);
          if (Math.hypot(afterWp.x - playerX, afterWp.z - playerZ) > 155) {
            const nearRoadX = Math.round(playerX / BLOCK) * BLOCK;
            const nearRoadZ = Math.round(playerZ / BLOCK) * BLOCK;
            if (tc.axis === 'z') {
              tc.roadCoord = nearRoadX + (i % 2 === 0 ? 0 : BLOCK);
              tc.posAlong = playerZ - tc.dir * 115;
            } else {
              tc.roadCoord = nearRoadZ + (i % 2 === 0 ? 0 : -BLOCK);
              tc.posAlong = playerX - tc.dir * 115;
            }
          }

          const finalWp = getTrafficWorldPos(tc);
          tc.car.root.position.set(finalWp.x, 0, finalWp.z);
          tc.car.root.rotation.y = finalWp.rotY;
          for (const wh of tc.car.wheels) wh.rotation.x += tc.speedMps * dt * 2;

          // COLLISION SOLIDE 2D JOUEUR ↔ VOITURE IA (active en ligne droite ET en plein virage !)
          const cdx = playerX - finalWp.x;
          const cdz = playerZ - finalWp.z;
          const cdist = Math.hypot(cdx, cdz);
          if (rolloverTimer <= 0 && cdist < 3.25) {
            const nx = cdist > 0.01 ? cdx / cdist : 1;
            const nz = cdist > 0.01 ? cdz / cdist : 0;
            const push = 3.3 - cdist;
            playerX += nx * push;
            playerZ += nz * push;
            speedKmh = 0;
            tc.speedMps = 0;
            triggerCrash('Collision ! Les véhicules se sont arrêtés : contourne prudemment l’obstacle.');
          }
        }

        // 5. ÉVÉNEMENTS DU SCÉNARIO (panneaux, feux, piétons, agents, ralentisseurs, priorités)
        for (const evVis of eventVisuals) {
          const ev = evVis.event;
          const dist = ev.declencheur_m - distanceM;

          // Place ou reprojette l'événement devant le joueur sur son avenue actuelle
          if (dist > 14 && dist < 130) {
            if (!evVis.placed) {
              placeEventAhead(evVis, dist);
            } else {
              // Si le joueur a tourné sur une autre rue avant d'atteindre cet événement, on le place devant lui
              const evDistNow = Math.hypot(evVis.worldX - playerX, evVis.worldZ - playerZ);
              if (evDistNow > dist + 30) {
                placeEventAhead(evVis, dist);
              }
            }
          }

          if (!evVis.placed) continue;

          if (evVis.lightMeshes) {
            evVis.lightMeshes.red.emissiveIntensity = liveLight === 'rouge' ? 2.2 : 0.05;
            evVis.lightMeshes.yellow.emissiveIntensity = liveLight === 'jaune' ? 2.2 : 0.05;
            evVis.lightMeshes.green.emissiveIntensity = liveLight === 'vert' ? 2.2 : 0.05;
          }

          // COLLISION SOLIDE AVEC LE POTEAU DU PANNEAU / FEU (impossible de traverser un panneau en tournant !)
          if (evVis.signLocalX !== null) {
            const cosY = Math.cos(evVis.worldYaw);
            const sinY = Math.sin(evVis.worldYaw);
            const sx = evVis.worldX + evVis.signLocalX * cosY;
            const sz = evVis.worldZ - evVis.signLocalX * sinY;
            const sdx = playerX - sx;
            const sdz = playerZ - sz;
            const sdist = Math.hypot(sdx, sdz);
            if (sdist < 1.45) {
              const nx = sdist > 0.01 ? sdx / sdist : -1;
              const nz = sdist > 0.01 ? sdz / sdist : 0;
              playerX = sx + nx * 1.5;
              playerZ = sz + nz * 1.5;
              speedKmh = 0;
              triggerCrash('Collision avec un panneau de signalisation ! Reste bien sur la chaussée.');
            }
          }

          // Piéton 3D traverse UNE SEULE FOIS + collision solide
          if (evVis.pedestrian && dist < 75) {
            if (evVis.pedProgress < 1) {
              evVis.pedProgress = Math.min(1, evVis.pedProgress + dt * 0.28);
              const swing = Math.sin(pedPhase) * 0.55;
              evVis.pedestrian.leftLeg.rotation.x = swing;
              evVis.pedestrian.rightLeg.rotation.x = -swing;
              evVis.pedestrian.leftArm.rotation.x = -swing;
              evVis.pedestrian.rightArm.rotation.x = swing;
            } else {
              evVis.pedestrian.leftLeg.rotation.x = 0;
              evVis.pedestrian.rightLeg.rotation.x = 0;
              evVis.pedestrian.leftArm.rotation.x = 0;
              evVis.pedestrian.rightArm.rotation.x = 0;
            }
            const localX = -5.8 + evVis.pedProgress * 11.6;
            evVis.pedestrian.group.position.x = localX;

            const cosY = Math.cos(evVis.worldYaw);
            const sinY = Math.sin(evVis.worldYaw);
            const px = evVis.worldX + localX * cosY;
            const pz = evVis.worldZ - localX * sinY;
            const pdx = playerX - px;
            const pdz = playerZ - pz;
            const pdist = Math.hypot(pdx, pdz);
            if (pdist < 1.75) {
              const nx = pdist > 0.01 ? pdx / pdist : 0;
              const nz = pdist > 0.01 ? pdz / pdist : 1;
              playerX = px + nx * 1.8;
              playerZ = pz + nz * 1.8;
              speedKmh = 0;
              triggerCrash('Arrêt immédiat ! Laisse toujours passer le piéton sur le passage clouté.');
            }
          }

          // Voitures latérales aux carrefours + collision solide
          if ((evVis.leftCar || evVis.rightCar) && dist < 85 && evVis.carProgress < 1) {
            const nextProg = Math.min(1, evVis.carProgress + dt * 0.22);
            const cosY = Math.cos(evVis.worldYaw);
            const sinY = Math.sin(evVis.worldYaw);
            const checkCrossCar = (localX: number, localZ: number) => {
              const wx = evVis.worldX + localX * cosY + localZ * sinY;
              const wz = evVis.worldZ - localX * sinY + localZ * cosY;
              const dx = playerX - wx;
              const dz = playerZ - wz;
              const d = Math.hypot(dx, dz);
              if (d < 3.1) {
                const nx = d > 0.01 ? dx / d : 0;
                const nz = d > 0.01 ? dz / d : 1;
                playerX = wx + nx * 3.15;
                playerZ = wz + nz * 3.15;
                speedKmh = 0;
                triggerCrash('Collision au carrefour ! Laisse passer le véhicule prioritaire.');
                return true;
              }
              return false;
            };
            const lx = -16 + nextProg * 32;
            const rx = 16 - nextProg * 32;
            const hit =
              (evVis.leftCar ? checkCrossCar(lx, -1.8) : false) ||
              (evVis.rightCar ? checkCrossCar(rx, 1.8) : false);
            if (!hit) {
              evVis.carProgress = nextProg;
              if (evVis.leftCar) evVis.leftCar.root.position.x = lx;
              if (evVis.rightCar) evVis.rightCar.root.position.x = rx;
            }
          }

          // Agent de circulation 3D + collision solide
          if (evVis.agent) {
            const adx = playerX - evVis.worldX;
            const adz = playerZ - evVis.worldZ;
            const adist = Math.hypot(adx, adz);
            if (adist < 1.85) {
              const nx = adist > 0.01 ? adx / adist : 0;
              const nz = adist > 0.01 ? adz / adist : 1;
              playerX = evVis.worldX + nx * 1.9;
              playerZ = evVis.worldZ + nz * 1.9;
              speedKmh = 0;
              triggerCrash(
                'Arrêt immédiat ! Tu ne peux pas traverser l’agent de circulation : respecte son geste.'
              );
            }
          }

          // Dos d'âne physique + renversement si > 55 km/h
          const distToEvWorld = Math.hypot(evVis.worldX - playerX, evVis.worldZ - playerZ);
          if (
            (ev.sign_id === 'ind-ralentisseur' || ev.sign_id === 'danger-cassis') &&
            !bumpedEvents.has(ev.id) &&
            distToEvWorld < 3.2
          ) {
            bumpedEvents.add(ev.id);
            if (speedKmh > 55) {
              rolloverTimer = 2.2;
              crashShake = 1.0;
              bumpVel = 5.5;
              playCrashSound();
              crashCbRef.current('Perte de contrôle ! Tu as pris le dos d’âne trop vite (> 55 km/h).');
            } else {
              const strength = Math.max(0.35, Math.min(2.2, speedKmh / 28));
              bumpVel = 2.8 * strength;
              playSpeedBump(speedKmh);
            }
          }

          // Évaluation pédagogique des événements
          if (ev.type === 'priorite') {
            if (!triggeredPriority.has(ev.id) && dist <= 18 && dist >= -6) {
              triggeredPriority.add(ev.id);
              priorityPauseRef.current = true;
              prioCbRef.current(ev);
            }
            continue;
          }

          const startM = ev.declencheur_m - ev.fenetre_m;
          const endM = ev.declencheur_m + 14;
          if (distanceM >= startM && distanceM <= endM) {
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
            const localLane =
              Math.abs(Math.cos(evVis.worldYaw)) > 0.5
                ? signedMod(playerX, BLOCK) * Math.sign(Math.cos(evVis.worldYaw)) < 0
                  ? 'gauche'
                  : 'droite'
                : signedMod(playerZ, BLOCK) * Math.sign(-Math.sin(evVis.worldYaw)) < 0
                  ? 'gauche'
                  : 'droite';
            const snap: TelemetrySnapshot = {
              speedKmh,
              minSpeedInWindow: win.minSpeed,
              maxSpeedInWindow: win.maxSpeed,
              lane: localLane,
              stoppedInWindow: win.stopped,
              blinker: ctrl.blinker,
            };
            const evalEv: ScenarioEvent =
              ev.type === 'feu'
                ? {
                    ...ev,
                    feu_couleur: liveLight,
                    action_attendue: liveLight === 'vert' ? 'passer' : 'arreter',
                    msg_ok: liveLight === 'vert' ? 'Bien : tu es passé au feu vert.' : ev.msg_ok,
                    msg_erreur:
                      liveLight === 'vert'
                        ? 'Le feu est vert : avance prudemment.'
                        : ev.msg_erreur,
                  }
                : ev;
            const res = evaluateEvent(evalEv, snap);
            eventCbRef.current({ event: evalEv, passed: res.passed, message: res.message });
          }
        }

        // Ressort de suspension dos d'âne
        const springAcc = -110 * bumpOffset - 10 * bumpVel;
        bumpVel += springAcc * dt;
        bumpOffset += bumpVel * dt;

        // Mode Balade libre : distance infinie, les panneaux bouclent indéfiniment
        if (isLibre) {
          for (const evVis of eventVisuals) {
            if (distanceM - evVis.event.declencheur_m > 32) {
              const maxZ = Math.max(...eventVisuals.map((v) => v.event.declencheur_m));
              evVis.event = { ...evVis.event, declencheur_m: maxZ + 115 };
              evVis.placed = false;
              evVis.group.visible = false;
              evVis.pedProgress = 0;
              evVis.carProgress = 0;
              evaluated.delete(evVis.event.id);
              bumpedEvents.delete(evVis.event.id);
            }
          }
        } else if (distanceM >= scenario.longueur_m) {
          finished = true;
          completeCbRef.current();
        }
      }

      // Animation 3D de la voiture du joueur
      const shakeX = crashShake > 0 ? (Math.random() - 0.5) * 0.5 * crashShake : 0;
      const shakeY = crashShake > 0 ? (Math.random() - 0.5) * 0.35 * crashShake : 0;
      player.root.position.set(playerX, 0, playerZ);
      player.root.rotation.y = playerYaw;
      player.chassis.position.y = bumpOffset + (rolloverAngle > 0 ? Math.sin(rolloverAngle) * 0.85 : 0);
      player.chassis.rotation.z = -steerAngle * 0.055 + rolloverAngle;
      player.frontLeftPivot.rotation.y = -steerAngle * 0.55;
      player.frontRightPivot.rotation.y = -steerAngle * 0.55;
      for (const wh of player.wheels) wh.rotation.x = -wheelSpin;

      if (player.brakeMat) {
        player.brakeMat.emissiveIntensity = ctrl.brake ? 3.2 : 0.28;
      }
      const blinkOn = Math.floor(now / 280) % 2 === 0;
      if (player.blinkLeftMat) {
        player.blinkLeftMat.emissiveIntensity = ctrl.blinker === 'gauche' && blinkOn ? 3.0 : 0;
      }
      if (player.blinkRightMat) {
        player.blinkRightMat.emissiveIntensity = ctrl.blinker === 'droite' && blinkOn ? 3.0 : 0;
      }

      // Caméra qui suit fidèlement la voiture à 360° (Intérieur / Extérieur)
      const fwdX = -Math.sin(playerYaw);
      const fwdZ = -Math.cos(playerYaw);
      if (viewRef.current === 'cockpit') {
        cockpitGroup.visible = true;
        steeringWheel.rotation.z = -steerAngle * 1.35;
        camera.position.set(
          playerX - fwdX * 0.2 + shakeX,
          1.3 + bumpOffset * 0.75 + shakeY,
          playerZ - fwdZ * 0.2
        );
        camera.lookAt(playerX + fwdX * 24, 1.15, playerZ + fwdZ * 24);
      } else {
        cockpitGroup.visible = false;
        const camDist = 7.4;
        camera.position.set(
          playerX - fwdX * camDist + shakeX,
          3.1 + bumpOffset * 0.4 + shakeY,
          playerZ - fwdZ * camDist
        );
        camera.lookAt(playerX + fwdX * 14, 1.0, playerZ + fwdZ * 14);
      }

      renderer.render(scene, camera);

      // Mise à jour HUD React (12 Hz)
      if (now - lastHudEmit > 85) {
        lastHudEmit = now;
        let activeEvent: ScenarioEvent | null = null;
        let upcomingDistanceM: number | null = null;
        for (const evVis of eventVisuals) {
          const ev = evVis.event;
          const d = ev.declencheur_m - distanceM;
          if (d >= -12 && d <= 125 && !evaluated.has(ev.id)) {
            if (upcomingDistanceM === null || d < upcomingDistanceM) {
              activeEvent = ev;
              upcomingDistanceM = Math.max(0, Math.round(d));
            }
          }
        }
        hudCbRef.current({
          speedKmh: Math.round(Math.abs(speedKmh)),
          distanceM: Math.min(scenario.longueur_m, Math.round(distanceM)),
          totalM: scenario.longueur_m,
          lane: signedMod(playerX, BLOCK) < 0 ? 'gauche' : 'droite',
          blinker: ctrl.blinker,
          steerAngle,
          gear: !ctrl.engineStarted ? 'N' : speedKmh < -0.5 ? 'R' : 'D',
          activeEvent,
          upcomingDistanceM,
        });
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      engineSound.stop();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scenario, signsById, controlsRef, priorityPauseRef]);

  return <div ref={containerRef} className="w-full h-full touch-none select-none" />;
}
