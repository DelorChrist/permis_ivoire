import type { Sign } from '../content/schemas';
import { clsx } from '../utils/clsx';

interface SignPlateProps {
  sign: Sign;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SignPlateProps['size']>, string> = {
  xs: 'w-10 h-10',
  sm: 'w-14 h-14',
  md: 'w-20 h-20',
  lg: 'w-28 h-28',
  xl: 'w-44 h-44',
};

const RED = '#C8102E';
const BLUE = '#0055A4';
const YELLOW = '#FFC72C';
const GREEN = '#008A52';
const ORANGE = '#E65100';
const INK = '#1C1F22';
const WHITE = '#FFFEFA';

/**
 * Renders an authentic, razor-sharp SVG representation of a road sign from the booklet.
 */
export function SignPlate({ sign, size = 'md', className }: SignPlateProps) {
  const code = sign.visuel?.code ?? sign.id;
  const label = sign.visuel?.label;

  return (
    <div
      className={clsx(
        'inline-flex items-center justify-center shrink-0 select-none',
        SIZE_CLASSES[size],
        className
      )}
      role="img"
      aria-label={`Panneau : ${sign.nom}`}
    >
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]"
        xmlns="http://www.w3.org/2000/svg"
      >
        {renderSignGraphic(code, sign, label)}
      </svg>
    </div>
  );
}

function TriangleFrame({
  fill = WHITE,
  stroke = RED,
  inverted = false,
}: {
  fill?: string;
  stroke?: string;
  inverted?: boolean;
}) {
  const pts = inverted ? '12,18 108,18 60,104' : '60,12 110,100 10,100';
  return (
    <g>
      <polygon
        points={pts}
        fill={WHITE}
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
        opacity="0.25"
      />
      <polygon
        points={pts}
        fill={fill}
        stroke={stroke}
        strokeWidth="12"
        strokeLinejoin="round"
      />
      <polygon
        points={pts}
        fill={fill}
        stroke={fill}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </g>
  );
}

function CircleFrame({
  fill = WHITE,
  stroke = RED,
  strokeWidth = 13,
}: {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  return (
    <g>
      <circle cx="60" cy="60" r="52" fill={WHITE} stroke={INK} strokeWidth="1.5" opacity="0.25" />
      <circle cx="60" cy="60" r="46" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
    </g>
  );
}

function SquareFrame({
  fill = BLUE,
  border = WHITE,
  outer = BLUE,
}: {
  fill?: string;
  border?: string;
  outer?: string;
}) {
  return (
    <g>
      <rect x="8" y="8" width="104" height="104" rx="12" fill={outer} stroke={INK} strokeWidth="1.5" opacity="0.25" />
      <rect x="8" y="8" width="104" height="104" rx="12" fill={outer} />
      <rect x="13" y="13" width="94" height="94" rx="8" fill={fill} stroke={border} strokeWidth="4" />
    </g>
  );
}

function RedSlash({ color = RED, width = 10 }: { color?: string; width?: number }) {
  return (
    <line
      x1="28"
      y1="92"
      x2="92"
      y2="28"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  );
}

function MultiLineText({
  text,
  y = 60,
  fontSize = 14,
  fill = INK,
  lineHeight = 16,
}: {
  text: string;
  y?: number;
  fontSize?: number;
  fill?: string;
  lineHeight?: number;
}) {
  const lines = text.split('\n');
  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  return (
    <text
      x="60"
      textAnchor="middle"
      fill={fill}
      fontSize={fontSize}
      fontWeight="800"
      fontFamily="'Barlow Condensed', system-ui, sans-serif"
      dominantBaseline="central"
    >
      {lines.map((line, i) => (
        <tspan key={i} x="60" y={startY + i * lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function CarGlyph({ x, y, fill = INK, scale = 1 }: { x: number; y: number; fill?: string; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <rect x="-12" y="-3" width="24" height="12" rx="3" fill={fill} />
      <path d="M-9 -3 L-6 -10 L6 -10 L9 -3 Z" fill={fill} />
      <rect x="-10" y="9" width="5" height="4" rx="1" fill={fill} />
      <rect x="5" y="9" width="5" height="4" rx="1" fill={fill} />
    </g>
  );
}

function PedestrianGlyph({ x = 60, y = 62, fill = INK, scale = 1 }: { x?: number; y?: number; fill?: string; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} fill={fill}>
      <circle cx="0" cy="-21" r="6" />
      <path d="M-3 -13 L3 -13 L5 3 L-5 3 Z" />
      <line x1="-2" y1="2" x2="-9" y2="20" stroke={fill} strokeWidth="5" strokeLinecap="round" />
      <line x1="2" y1="2" x2="10" y2="20" stroke={fill} strokeWidth="5" strokeLinecap="round" />
      <line x1="-2" y1="-10" x2="-12" y2="1" stroke={fill} strokeWidth="4.5" strokeLinecap="round" />
      <line x1="2" y1="-10" x2="12" y2="-1" stroke={fill} strokeWidth="4.5" strokeLinecap="round" />
    </g>
  );
}

function BikeGlyph({ x = 60, y = 64, color = INK, scale = 1 }: { x?: number; y?: number; color?: string; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} fill="none" stroke={color} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="-18" cy="8" r="10" />
      <circle cx="18" cy="8" r="10" />
      <path d="M-18 8 L-5 -8 L10 -8 L18 8 M-5 -8 L0 8 L-18 8 M10 -8 L6 -16 L13 -16 M-8 -11 L-1 -11" />
    </g>
  );
}

function HornGlyph({ color = INK, scale = 1 }: { color?: string; scale?: number }) {
  return (
    <g transform={`translate(60,60) scale(${scale})`} fill={color}>
      <path d="M-24 -6 L-6 -6 L18 -18 L18 18 L-6 6 L-24 6 Z" />
      <path d="M-18 6 L-12 18 L-6 18 L-10 6 Z" />
    </g>
  );
}

function BusGlyph({ x = 60, y = 60, fill = INK, scale = 1 }: { x?: number; y?: number; fill?: string; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} fill={fill}>
      <rect x="-26" y="-13" width="52" height="23" rx="4" />
      <rect x="-21" y="-8" width="9" height="8" rx="1.5" fill={WHITE} opacity="0.9" />
      <rect x="-8" y="-8" width="9" height="8" rx="1.5" fill={WHITE} opacity="0.9" />
      <rect x="5" y="-8" width="9" height="8" rx="1.5" fill={WHITE} opacity="0.9" />
      <rect x="17" y="-8" width="6" height="8" rx="1.5" fill={WHITE} opacity="0.9" />
      <circle cx="-15" cy="11" r="5" />
      <circle cx="15" cy="11" r="5" />
    </g>
  );
}

function TruckGlyph({ x = 60, y = 60, fill = INK, scale = 1 }: { x?: number; y?: number; fill?: string; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} fill={fill}>
      <rect x="-26" y="-14" width="33" height="23" rx="2" />
      <path d="M9 -7 L20 -7 L26 2 L26 9 L9 9 Z" />
      <circle cx="-14" cy="11" r="5" />
      <circle cx="16" cy="11" r="5" />
    </g>
  );
}

function renderSignGraphic(code: string, sign: Sign, label?: string) {
  // === DANGER PERMANENT (triangles blancs bordés de rouge) ===
  switch (code) {
    case 'danger-virage-droite':
      return (
        <g>
          <TriangleFrame />
          <path d="M48 88 L48 70 Q48 56 66 56 L70 56" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <polygon points="78,56 65,46 65,66" fill={INK} />
        </g>
      );
    case 'danger-virage-gauche':
      return (
        <g>
          <TriangleFrame />
          <path d="M72 88 L72 70 Q72 56 54 56 L50 56" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <polygon points="42,56 55,46 55,66" fill={INK} />
        </g>
      );
    case 'danger-succession-droite':
      return (
        <g>
          <TriangleFrame />
          <path d="M52 90 L52 76 L68 68 L68 56 L56 50" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="50,45 64,44 55,58" fill={INK} />
        </g>
      );
    case 'danger-succession-gauche':
      return (
        <g>
          <TriangleFrame />
          <path d="M68 90 L68 76 L52 68 L52 56 L64 50" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="70,45 56,44 65,58" fill={INK} />
        </g>
      );
    case 'danger-cassis':
      return (
        <g>
          <TriangleFrame />
          <path d="M32 88 Q40 72 48 82 Q60 66 72 82 Q80 72 88 88 Z" fill={INK} />
        </g>
      );
    case 'danger-retrecie-droite':
      return (
        <g>
          <TriangleFrame />
          <line x1="48" y1="90" x2="48" y2="48" stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <path d="M74 90 L74 72 L64 60 L64 48" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'danger-retrecie-gauche':
      return (
        <g>
          <TriangleFrame />
          <line x1="72" y1="90" x2="72" y2="48" stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <path d="M46 90 L46 72 L56 60 L56 48" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'danger-retrecie-principale':
    case 'temp-chaussee-retrecie':
      return (
        <g>
          <TriangleFrame fill={code.startsWith('temp-') ? YELLOW : WHITE} />
          <path d="M46 90 L46 72 L54 60 L54 48" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M74 90 L74 72 L66 60 L66 48" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'danger-chaussee-glissante':
    case 'temp-chaussee-glissante':
      return (
        <g>
          <TriangleFrame fill={code.startsWith('temp-') ? YELLOW : WHITE} />
          <CarGlyph x={60} y={58} scale={0.95} />
          <path d="M48 73 Q40 80 50 85 Q60 90 50 94" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M72 73 Q64 80 74 85 Q82 89 72 94" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
    case 'danger-pont-mobile':
      return (
        <g>
          <TriangleFrame />
          <path d="M28 84 L48 84 L48 92 L28 92 Z M72 84 L92 84 L92 92 L72 92 Z" fill={INK} />
          <line x1="46" y1="84" x2="72" y2="56" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path d="M49 90 Q55 86 60 90 Q65 94 71 90" fill="none" stroke={BLUE} strokeWidth="3.5" />
        </g>
      );
    case 'danger-pn-barriere':
      return (
        <g>
          <TriangleFrame />
          <g stroke={INK} strokeWidth="5" strokeLinecap="round">
            <line x1="38" y1="74" x2="82" y2="74" />
            <line x1="38" y1="84" x2="82" y2="84" />
            <line x1="44" y1="68" x2="44" y2="90" />
            <line x1="54" y1="68" x2="54" y2="90" />
            <line x1="66" y1="68" x2="66" y2="90" />
            <line x1="76" y1="68" x2="76" y2="90" />
          </g>
        </g>
      );
    case 'danger-pn-sans-barriere':
      return (
        <g>
          <TriangleFrame />
          <rect x="44" y="72" width="28" height="12" rx="2" fill={INK} />
          <rect x="64" y="64" width="12" height="14" rx="1.5" fill={INK} />
          <rect x="47" y="64" width="6" height="9" fill={INK} />
          <circle cx="50" cy="87" r="4" fill={INK} />
          <circle cx="60" cy="87" r="4" fill={INK} />
          <circle cx="70" cy="87" r="4" fill={INK} />
          <circle cx="52" cy="57" r="5" fill={INK} opacity="0.55" />
          <circle cx="60" cy="50" r="6" fill={INK} opacity="0.35" />
        </g>
      );

    // === INTERDICTION ===
    case 'interd-circulation-interdite':
      return <CircleFrame fill={WHITE} stroke={RED} strokeWidth={15} />;
    case 'interd-sens-interdit':
      return (
        <g>
          <circle cx="60" cy="60" r="50" fill={RED} stroke={WHITE} strokeWidth="3" />
          <rect x="26" y="51" width="68" height="18" rx="2" fill={WHITE} />
        </g>
      );
    case 'interd-tourner-droite':
      return (
        <g>
          <CircleFrame />
          <path d="M46 84 L46 58 Q46 48 58 48 L70 48" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <polygon points="82,48 67,37 67,59" fill={INK} />
          <RedSlash />
        </g>
      );
    case 'interd-tourner-gauche':
      return (
        <g>
          <CircleFrame />
          <path d="M74 84 L74 58 Q74 48 62 48 L50 48" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <polygon points="38,48 53,37 53,59" fill={INK} />
          <RedSlash />
        </g>
      );
    case 'interd-demi-tour':
      return (
        <g>
          <CircleFrame />
          <path d="M48 82 L48 52 Q48 36 60 36 Q72 36 72 52 L72 72" fill="none" stroke={INK} strokeWidth="8.5" strokeLinecap="round" />
          <polygon points="72,85 62,70 82,70" fill={INK} />
          <RedSlash />
        </g>
      );
    case 'interd-depasser':
      return (
        <g>
          <CircleFrame />
          <CarGlyph x={44} y={62} fill={RED} scale={0.95} />
          <CarGlyph x={76} y={62} fill={INK} scale={0.95} />
        </g>
      );
    case 'interd-depasser-pl':
      return (
        <g>
          <CircleFrame />
          <TruckGlyph x={44} y={62} fill={RED} scale={0.55} />
          <CarGlyph x={78} y={62} fill={INK} scale={0.9} />
        </g>
      );
    case 'interd-halte-douane':
    case 'interd-halte-gendarmerie':
    case 'interd-halte-police':
    case 'interd-halte-peage':
      return (
        <g>
          <CircleFrame />
          <line x1="25" y1="60" x2="95" y2="60" stroke={INK} strokeWidth="6" />
          <MultiLineText text="HALTE" y={42} fontSize={18} fill={INK} />
          <MultiLineText text={label ?? ''} y={78} fontSize={code === 'interd-halte-gendarmerie' ? 12 : 16} fill={INK} />
        </g>
      );
    case 'interd-moteur-sauf-cyclo':
      return (
        <g>
          <CircleFrame />
          <CarGlyph x={68} y={48} scale={0.78} />
          <BikeGlyph x={46} y={70} scale={0.62} />
          <RedSlash />
        </g>
      );
    case 'interd-tous-moteurs':
      return (
        <g>
          <CircleFrame />
          <CarGlyph x={70} y={46} scale={0.68} />
          <BikeGlyph x={44} y={62} scale={0.52} />
          <BikeGlyph x={68} y={78} scale={0.52} />
          <RedSlash />
        </g>
      );
    case 'interd-marchandises':
      return (
        <g>
          <CircleFrame />
          <TruckGlyph x={60} y={60} scale={0.92} />
        </g>
      );
    case 'interd-pietons':
      return (
        <g>
          <CircleFrame />
          <PedestrianGlyph x={60} y={60} scale={1.1} />
        </g>
      );
    case 'interd-cycles':
      return (
        <g>
          <CircleFrame />
          <BikeGlyph x={60} y={56} scale={1.05} />
        </g>
      );
    case 'interd-traction-animale':
      return (
        <g>
          <CircleFrame />
          <rect x="34" y="54" width="24" height="14" rx="2" fill={INK} />
          <circle cx="46" cy="70" r="6" fill="none" stroke={INK} strokeWidth="3" />
          <path d="M58 60 L74 52 L82 60 L82 72 M70 60 L70 72" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case 'interd-agricole':
      return (
        <g>
          <CircleFrame />
          <rect x="44" y="50" width="28" height="16" rx="2" fill={INK} />
          <rect x="44" y="38" width="14" height="12" rx="2" fill={INK} />
          <circle cx="48" cy="70" r="10" fill={INK} />
          <circle cx="72" cy="73" r="6" fill={INK} />
        </g>
      );
    case 'interd-charrettes-bras':
      return (
        <g>
          <CircleFrame />
          <PedestrianGlyph x={72} y={58} scale={0.78} />
          <path d="M34 62 L56 62 L62 56" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="44" cy="72" r="7" fill="none" stroke={INK} strokeWidth="3.5" />
        </g>
      );
    case 'interd-transport-commun':
      return (
        <g>
          <CircleFrame />
          <BusGlyph x={60} y={60} scale={0.92} />
        </g>
      );
    case 'interd-cyclomoteurs':
    case 'interd-motos':
      return (
        <g>
          <CircleFrame />
          <BikeGlyph x={60} y={58} scale={code === 'interd-motos' ? 1.15 : 0.92} />
          <line x1="48" y1="62" x2="72" y2="62" stroke={INK} strokeWidth={code === 'interd-motos' ? 6 : 4} />
        </g>
      );
    case 'interd-longueur-10m':
      return (
        <g>
          <CircleFrame />
          <TruckGlyph x={60} y={50} scale={0.72} />
          <MultiLineText text={label ?? '10 m'} y={76} fontSize={18} />
        </g>
      );
    case 'interd-largeur-2-5m':
      return (
        <g>
          <CircleFrame />
          <polygon points="22,60 32,50 32,70" fill={INK} />
          <polygon points="98,60 88,50 88,70" fill={INK} />
          <MultiLineText text={label ?? '2,5 m'} y={60} fontSize={26} />
        </g>
      );
    case 'interd-hauteur-3-5m':
      return (
        <g>
          <CircleFrame />
          <polygon points="60,22 50,32 70,32" fill={INK} />
          <polygon points="60,98 50,88 70,88" fill={INK} />
          <MultiLineText text={label ?? '3,5 m'} y={60} fontSize={26} />
        </g>
      );
    case 'interd-poids-5-5t':
    case 'interd-vitesse-50':
    case 'interd-intervalle-70m':
      return (
        <g>
          <CircleFrame />
          <MultiLineText text={label ?? ''} y={61} fontSize={code === 'interd-vitesse-50' ? 42 : 30} />
        </g>
      );
    case 'interd-essieu-2-5t':
      return (
        <g>
          <CircleFrame />
          <MultiLineText text={label ?? '2,5t'} y={45} fontSize={24} />
          <line x1="40" y1="68" x2="80" y2="68" stroke={INK} strokeWidth="5" />
          <circle cx="40" cy="68" r="8" fill={INK} />
          <circle cx="80" cy="68" r="8" fill={INK} />
        </g>
      );
    case 'interd-ceder-sens-inverse':
      return (
        <g>
          <CircleFrame />
          <line x1="48" y1="84" x2="48" y2="42" stroke={RED} strokeWidth="8" strokeLinecap="round" />
          <polygon points="48,30 37,46 59,46" fill={RED} />
          <line x1="72" y1="36" x2="72" y2="78" stroke={INK} strokeWidth="8" strokeLinecap="round" />
          <polygon points="72,90 61,74 83,74" fill={INK} />
        </g>
      );
    case 'interd-klaxon':
      return (
        <g>
          <CircleFrame />
          <HornGlyph scale={0.95} />
          <RedSlash />
        </g>
      );
    case 'interd-explosifs':
      return (
        <g>
          <CircleFrame />
          <CarGlyph x={60} y={70} scale={0.95} />
          <polygon points="60,34 65,46 78,42 70,52 78,60 64,58 60,68 56,58 42,60 50,52 42,42 55,46" fill={ORANGE} />
        </g>
      );
    case 'interd-polluants-eaux':
      return (
        <g>
          <CircleFrame />
          <rect x="44" y="38" width="32" height="16" rx="8" fill={ORANGE} />
          <rect x="40" y="56" width="40" height="8" rx="2" fill={INK} />
          <path d="M36 74 Q48 68 60 74 Q72 80 84 74" fill="none" stroke={BLUE} strokeWidth="4" />
          <path d="M36 84 Q48 78 60 84 Q72 90 84 84" fill="none" stroke={BLUE} strokeWidth="4" />
        </g>
      );
    case 'interd-matieres-dangereuses':
      return (
        <g>
          <CircleFrame />
          <rect x="42" y="36" width="36" height="24" rx="2" fill={ORANGE} stroke={INK} strokeWidth="3" />
          <rect x="38" y="64" width="44" height="10" rx="2" fill={INK} />
          <circle cx="44" cy="78" r="5" fill={INK} />
          <circle cx="76" cy="78" r="5" fill={INK} />
        </g>
      );
    case 'interd-caravane':
      return (
        <g>
          <CircleFrame />
          <rect x="36" y="48" width="44" height="24" rx="7" fill={INK} />
          <rect x="44" y="54" width="14" height="8" rx="1.5" fill={WHITE} />
          <rect x="64" y="54" width="10" height="8" rx="1.5" fill={WHITE} />
          <circle cx="56" cy="74" r="6" fill={INK} />
          <line x1="80" y1="68" x2="90" y2="68" stroke={INK} strokeWidth="4" />
        </g>
      );
    case 'interd-inscription':
      return (
        <g>
          <CircleFrame />
          <MultiLineText text={label ?? ''} y={60} fontSize={14} lineHeight={16} />
        </g>
      );

    // === FIN D'INTERDICTION ===
    case 'fin-interd-toutes':
      return (
        <g>
          <CircleFrame fill={WHITE} stroke={INK} strokeWidth={8} />
          <RedSlash color={INK} width={11} />
        </g>
      );
    case 'fin-interd-vitesse-70':
      return (
        <g>
          <CircleFrame fill={WHITE} stroke={INK} strokeWidth={8} />
          <MultiLineText text={label ?? '70'} y={61} fontSize={40} fill={INK} />
          <RedSlash color={INK} width={7} />
        </g>
      );
    case 'fin-interd-depasser':
      return (
        <g>
          <CircleFrame fill={WHITE} stroke={INK} strokeWidth={8} />
          <CarGlyph x={44} y={62} fill="#555C63" scale={0.9} />
          <CarGlyph x={76} y={62} fill="#555C63" scale={0.9} />
          <RedSlash color={INK} width={7} />
        </g>
      );
    case 'fin-interd-depasser-pl':
      return (
        <g>
          <CircleFrame fill={WHITE} stroke={INK} strokeWidth={8} />
          <TruckGlyph x={44} y={62} fill="#555C63" scale={0.55} />
          <CarGlyph x={78} y={62} fill="#555C63" scale={0.9} />
          <RedSlash color={INK} width={7} />
        </g>
      );
    case 'fin-interd-klaxon':
      return (
        <g>
          <CircleFrame fill={WHITE} stroke={INK} strokeWidth={8} />
          <HornGlyph color="#555C63" scale={0.9} />
          <RedSlash color={INK} width={7} />
        </g>
      );
    case 'fin-interd-inscription':
      return (
        <g>
          <CircleFrame fill={WHITE} stroke={INK} strokeWidth={8} />
          <MultiLineText text={label ?? 'FIN'} y={60} fontSize={12} fill="#555C63" lineHeight={14} />
        </g>
      );

    // === OBLIGATION (et FIN D'OBLIGATION) ===
    case 'oblig-tourner-droite':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <line x1="28" y1="60" x2="76" y2="60" stroke={WHITE} strokeWidth="11" strokeLinecap="round" />
          <polygon points="94,60 72,42 72,78" fill={WHITE} />
        </g>
      );
    case 'oblig-tourner-gauche':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <line x1="92" y1="60" x2="44" y2="60" stroke={WHITE} strokeWidth="11" strokeLinecap="round" />
          <polygon points="26,60 48,42 48,78" fill={WHITE} />
        </g>
      );
    case 'oblig-contournement-droite':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <line x1="36" y1="36" x2="74" y2="74" stroke={WHITE} strokeWidth="11" strokeLinecap="round" />
          <polygon points="86,86 58,82 82,58" fill={WHITE} />
        </g>
      );
    case 'oblig-contournement-gauche':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <line x1="84" y1="36" x2="46" y2="74" stroke={WHITE} strokeWidth="11" strokeLinecap="round" />
          <polygon points="34,86 38,58 62,82" fill={WHITE} />
        </g>
      );
    case 'oblig-tout-droit':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <line x1="60" y1="92" x2="60" y2="44" stroke={WHITE} strokeWidth="11" strokeLinecap="round" />
          <polygon points="60,26 42,48 78,48" fill={WHITE} />
        </g>
      );
    case 'oblig-intersection-droite':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <path d="M46 88 L46 56 Q46 46 58 46 L72 46" fill="none" stroke={WHITE} strokeWidth="10" strokeLinecap="round" />
          <polygon points="88,46 68,32 68,60" fill={WHITE} />
        </g>
      );
    case 'oblig-intersection-gauche':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <path d="M74 88 L74 56 Q74 46 62 46 L48 46" fill="none" stroke={WHITE} strokeWidth="10" strokeLinecap="round" />
          <polygon points="32,46 52,32 52,60" fill={WHITE} />
        </g>
      );
    case 'oblig-droit-ou-droite':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <line x1="50" y1="88" x2="50" y2="40" stroke={WHITE} strokeWidth="8.5" strokeLinecap="round" />
          <polygon points="50,24 38,42 62,42" fill={WHITE} />
          <path d="M50 66 Q50 56 64 56 L78 56" fill="none" stroke={WHITE} strokeWidth="8.5" strokeLinecap="round" />
          <polygon points="90,56 74,45 74,67" fill={WHITE} />
        </g>
      );
    case 'oblig-droit-ou-gauche':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <line x1="70" y1="88" x2="70" y2="40" stroke={WHITE} strokeWidth="8.5" strokeLinecap="round" />
          <polygon points="70,24 58,42 82,42" fill={WHITE} />
          <path d="M70 66 Q70 56 56 56 L42 56" fill="none" stroke={WHITE} strokeWidth="8.5" strokeLinecap="round" />
          <polygon points="30,56 46,45 46,67" fill={WHITE} />
        </g>
      );
    case 'oblig-gauche-ou-droite':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <path d="M60 88 L60 58 Q60 48 48 48 L40 48" fill="none" stroke={WHITE} strokeWidth="8.5" strokeLinecap="round" />
          <polygon points="28,48 44,37 44,59" fill={WHITE} />
          <path d="M60 58 Q60 48 72 48 L80 48" fill="none" stroke={WHITE} strokeWidth="8.5" strokeLinecap="round" />
          <polygon points="92,48 76,37 76,59" fill={WHITE} />
        </g>
      );
    case 'oblig-giratoire':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <path d="M60 28 A32 32 0 0 1 88 46" fill="none" stroke={WHITE} strokeWidth="8" strokeLinecap="round" />
          <polygon points="92,58 76,45 96,39" fill={WHITE} />
          <path d="M88 74 A32 32 0 0 1 46 88" fill="none" stroke={WHITE} strokeWidth="8" strokeLinecap="round" />
          <polygon points="34,82 52,82 40,98" fill={WHITE} />
          <path d="M32 68 A32 32 0 0 1 44 34" fill="none" stroke={WHITE} strokeWidth="8" strokeLinecap="round" />
          <polygon points="56,28 40,22 44,42" fill={WHITE} />
        </g>
      );
    case 'oblig-piste-cyclable':
    case 'fin-oblig-cyclable':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <BikeGlyph x={60} y={56} color={WHITE} scale={1.05} />
          {code.startsWith('fin-') && <RedSlash width={9} />}
        </g>
      );
    case 'oblig-pietons':
    case 'fin-oblig-pietons':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <PedestrianGlyph x={60} y={60} fill={WHITE} scale={1.1} />
          {code.startsWith('fin-') && <RedSlash width={9} />}
        </g>
      );
    case 'oblig-cavaliers':
    case 'fin-oblig-cavaliers':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <path d="M40 72 L40 54 L66 54 L76 40 L84 44 L76 58 L76 74 M48 54 L48 74 M58 40 L58 54" fill="none" stroke={WHITE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          {code.startsWith('fin-') && <RedSlash width={9} />}
        </g>
      );
    case 'oblig-chaines-neige':
    case 'fin-oblig-chaines-neige':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <rect x="44" y="34" width="32" height="52" rx="12" fill="none" stroke={WHITE} strokeWidth="7" />
          <path d="M44 48 L76 48 M44 60 L76 60 M44 72 L76 72" stroke={WHITE} strokeWidth="4" strokeDasharray="5 4" />
          {code.startsWith('fin-') && <RedSlash width={9} />}
        </g>
      );
    case 'oblig-vitesse-min-30':
    case 'fin-oblig-vitesse-min-30':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <MultiLineText text={label ?? '30'} y={61} fontSize={44} fill={WHITE} />
          {code.startsWith('fin-') && <RedSlash width={9} />}
        </g>
      );
    case 'oblig-voie-bus':
    case 'fin-oblig-voie-bus':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <BusGlyph x={60} y={60} fill={WHITE} scale={0.95} />
          {code.startsWith('fin-') && <RedSlash width={9} />}
        </g>
      );
    case 'oblig-voie-tramways':
    case 'fin-oblig-tramways':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <rect x="40" y="44" width="40" height="30" rx="5" fill={WHITE} />
          <rect x="46" y="50" width="12" height="10" rx="1" fill={BLUE} />
          <rect x="62" y="50" width="12" height="10" rx="1" fill={BLUE} />
          <path d="M52 44 L60 32 L68 44" fill="none" stroke={WHITE} strokeWidth="3.5" />
          {code.startsWith('fin-') && <RedSlash width={9} />}
        </g>
      );
    case 'oblig-allumez-feux':
    case 'fin-oblig-feux':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={WHITE} strokeWidth={5} />
          <MultiLineText text={label ?? ''} y={60} fontSize={code === 'fin-oblig-feux' ? 12 : 16} fill={WHITE} lineHeight={code === 'fin-oblig-feux' ? 14 : 18} />
        </g>
      );

    // === STATIONNEMENT ===
    case 'stat-interdit':
    case 'stat-interdit-1-15':
    case 'stat-interdit-16-31':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={RED} strokeWidth={13} />
          <line x1="28" y1="28" x2="92" y2="92" stroke={RED} strokeWidth="11" />
          {label && (
            <text
              x={code === 'stat-interdit-1-15' ? 68 : 50}
              y={code === 'stat-interdit-1-15' ? 46 : 74}
              textAnchor="middle"
              fill={WHITE}
              fontSize="16"
              fontWeight="800"
              fontFamily="'Barlow Condensed', system-ui, sans-serif"
            >
              {label}
            </text>
          )}
        </g>
      );
    case 'stat-arret-et-stat-interdits':
      return (
        <g>
          <CircleFrame fill={BLUE} stroke={RED} strokeWidth={13} />
          <line x1="28" y1="28" x2="92" y2="92" stroke={RED} strokeWidth="11" />
          <line x1="92" y1="28" x2="28" y2="92" stroke={RED} strokeWidth="11" />
        </g>
      );
    case 'stat-avant-apres':
    case 'stat-a-partir':
    case 'stat-jusquau':
    case 'stat-gauche':
    case 'stat-droite':
    case 'stat-marchandises':
    case 'stat-disque':
    case 'stat-payant':
      return (
        <g>
          <g transform="translate(0,-10) scale(0.84) translate(11,0)">
            <CircleFrame fill={BLUE} stroke={RED} strokeWidth={13} />
            <line x1="28" y1="28" x2="92" y2="92" stroke={RED} strokeWidth="11" />
          </g>
          <rect x="28" y="88" width="64" height="24" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" />
          {code === 'stat-avant-apres' && <MultiLineText text="↕" y={100} fontSize={18} />}
          {code === 'stat-a-partir' && <MultiLineText text="↑" y={100} fontSize={18} />}
          {code === 'stat-jusquau' && <MultiLineText text="↓" y={100} fontSize={18} />}
          {code === 'stat-gauche' && <MultiLineText text="←" y={100} fontSize={18} />}
          {code === 'stat-droite' && <MultiLineText text="→" y={100} fontSize={18} />}
          {code === 'stat-marchandises' && <TruckGlyph x={60} y={100} scale={0.45} />}
          {code === 'stat-disque' && <rect x="44" y="93" width="32" height="14" rx="2" fill="none" stroke={INK} strokeWidth="2.5" />}
          {code === 'stat-payant' && <MultiLineText text="PAYANT" y={100} fontSize={13} />}
        </g>
      );

    // === ZONES ===
    case 'zone-entree-stat-interdit':
    case 'zone-entree-alternee':
    case 'zone-entree-disque':
    case 'zone-entree-payant':
      return (
        <g>
          <rect x="14" y="10" width="92" height="100" rx="8" fill={WHITE} stroke={INK} strokeWidth="4" />
          <g transform="translate(0,4) scale(0.72) translate(23,14)">
            <CircleFrame fill={BLUE} stroke={RED} strokeWidth={14} />
            <line x1="28" y1="28" x2="92" y2="92" stroke={RED} strokeWidth="11" />
          </g>
          {code === 'zone-entree-alternee' && <MultiLineText text="1.15 / 16.31" y={92} fontSize={11} />}
          {code === 'zone-entree-disque' && <MultiLineText text="DISQUE" y={94} fontSize={12} />}
          {code === 'zone-entree-payant' && <MultiLineText text="PAYANT" y={94} fontSize={12} />}
        </g>
      );
    case 'zone-sortie-stat-interdit':
    case 'zone-sortie-alternee':
      return (
        <g>
          <rect x="14" y="10" width="92" height="100" rx="8" fill={WHITE} stroke={INK} strokeWidth="4" />
          <g transform="translate(0,4) scale(0.72) translate(23,14)">
            <CircleFrame fill="#7B828A" stroke="#4D5359" strokeWidth={14} />
            <line x1="28" y1="28" x2="92" y2="92" stroke="#4D5359" strokeWidth="11" />
          </g>
          <line x1="20" y1="102" x2="100" y2="18" stroke={INK} strokeWidth="7" />
        </g>
      );
    case 'zone-30-debut':
      return (
        <g>
          <rect x="16" y="10" width="88" height="100" rx="8" fill={WHITE} stroke={INK} strokeWidth="4" />
          <MultiLineText text="ZONE" y={28} fontSize={20} fill={INK} />
          <circle cx="60" cy="70" r="28" fill={WHITE} stroke={RED} strokeWidth="9" />
          <MultiLineText text="30" y={71} fontSize={26} fill={INK} />
        </g>
      );
    case 'zone-30-fin':
      return (
        <g>
          <rect x="16" y="10" width="88" height="100" rx="8" fill={WHITE} stroke={INK} strokeWidth="4" />
          <MultiLineText text="FIN DE ZONE" y={28} fontSize={13} fill={INK} />
          <circle cx="60" cy="70" r="28" fill={WHITE} stroke="#6E757D" strokeWidth="8" />
          <MultiLineText text="30" y={71} fontSize={26} fill="#6E757D" />
          <line x1="22" y1="102" x2="98" y2="20" stroke={INK} strokeWidth="7" />
        </g>
      );

    // === PASSAGE À NIVEAU ===
    case 'pn-une-voie':
    case 'pn-une-voie-stop':
    case 'pn-plusieurs-voies-lum':
    case 'pn-une-voie-lum':
      return (
        <g>
          <rect x="14" y="18" width="92" height={code === 'pn-une-voie-stop' ? 56 : 70} rx="8" fill="#E6E1D4" stroke="#8C9196" strokeWidth="2.5" />
          {code.includes('lum') && <circle cx="60" cy="24" r="9" fill={RED} stroke={INK} strokeWidth="2.5" />}
          <g transform={`translate(0,${code === 'pn-une-voie-stop' ? -8 : 0})`}>
            <line x1="24" y1="30" x2="96" y2="74" stroke={WHITE} strokeWidth="14" strokeLinecap="square" />
            <line x1="96" y1="30" x2="24" y2="74" stroke={WHITE} strokeWidth="14" strokeLinecap="square" />
            <line x1="24" y1="30" x2="96" y2="74" stroke={RED} strokeWidth="10" strokeDasharray="10 10" />
            <line x1="96" y1="30" x2="24" y2="74" stroke={RED} strokeWidth="10" strokeDasharray="10 10" />
          </g>
          {code === 'pn-plusieurs-voies-lum' && (
            <path d="M28 82 L60 66 L92 82" fill="none" stroke={RED} strokeWidth="8" strokeDasharray="10 8" />
          )}
          {code === 'pn-une-voie-stop' && (
            <g transform="translate(60,94) scale(0.36)">
              <polygon points="0,-46 32,-32 46,0 32,32 0,46 -32,32 -46,0 -32,-32" fill={RED} stroke={WHITE} strokeWidth="5" />
              <text x="0" y="2" textAnchor="middle" fill={WHITE} fontSize="28" fontWeight="800" dominantBaseline="central">STOP</text>
            </g>
          )}
        </g>
      );
    case 'pn-demi-barriere':
      return (
        <g>
          <rect x="44" y="42" width="32" height="66" rx="4" fill="#C7CBD1" stroke={INK} strokeWidth="3" />
          <circle cx="60" cy="36" r="10" fill={RED} stroke={INK} strokeWidth="3" />
          <rect x="10" y="48" width="60" height="10" rx="2" fill={WHITE} stroke={INK} strokeWidth="2" />
          <rect x="10" y="48" width="18" height="10" fill={RED} />
          <rect x="42" y="48" width="18" height="10" fill={RED} />
        </g>
      );

    // === INDICATION ===
    case 'ind-parking':
    case 'ind-hopital':
      return (
        <g>
          <SquareFrame />
          <MultiLineText text={label ?? ''} y={62} fontSize={68} fill={WHITE} />
        </g>
      );
    case 'ind-vitesse-conseillee-30':
    case 'ind-fin-vitesse-conseillee-30':
      return (
        <g>
          <SquareFrame />
          <MultiLineText text={label ?? '30'} y={62} fontSize={54} fill={WHITE} />
          {code === 'ind-fin-vitesse-conseillee-30' && <RedSlash width={11} />}
        </g>
      );
    case 'ind-taxis':
      return (
        <g>
          <SquareFrame />
          <MultiLineText text="TAXIS" y={62} fontSize={30} fill={WHITE} />
        </g>
      );
    case 'ind-sens-unique':
      return (
        <g>
          <SquareFrame />
          <line x1="60" y1="90" x2="60" y2="46" stroke={WHITE} strokeWidth="14" strokeLinecap="round" />
          <polygon points="60,26 38,50 82,50" fill={WHITE} />
        </g>
      );
    case 'ind-sans-issue':
      return (
        <g>
          <SquareFrame />
          <rect x="52" y="48" width="16" height="44" fill={WHITE} />
          <rect x="34" y="34" width="52" height="18" rx="2" fill={RED} stroke={WHITE} strokeWidth="2.5" />
        </g>
      );
    case 'ind-priorite-sens-inverse':
      return (
        <g>
          <SquareFrame />
          <line x1="44" y1="34" x2="44" y2="74" stroke={RED} strokeWidth="11" strokeLinecap="round" />
          <polygon points="44,90 30,70 58,70" fill={RED} />
          <line x1="76" y1="86" x2="76" y2="46" stroke={WHITE} strokeWidth="11" strokeLinecap="round" />
          <polygon points="76,30 62,50 90,50" fill={WHITE} />
        </g>
      );
    case 'ind-passage-pieton':
      return (
        <g>
          <SquareFrame />
          <polygon points="60,26 96,90 24,90" fill={WHITE} />
          <PedestrianGlyph x={60} y={62} scale={0.72} />
          <g fill={INK}>
            <rect x="38" y="81" width="7" height="5" />
            <rect x="50" y="81" width="7" height="5" />
            <rect x="62" y="81" width="7" height="5" />
            <rect x="74" y="81" width="7" height="5" />
          </g>
        </g>
      );
    case 'ind-ralentisseur':
      return (
        <g>
          <SquareFrame />
          <polygon points="60,26 96,90 24,90" fill={WHITE} />
          <path d="M36 86 Q60 60 84 86 Z" fill={INK} />
        </g>
      );
    case 'ind-autoroute-entree':
    case 'ind-autoroute-fin':
      return (
        <g>
          <SquareFrame />
          <polygon points="34,90 48,34 55,34 45,90" fill={WHITE} />
          <polygon points="86,90 72,34 65,34 75,90" fill={WHITE} />
          <rect x="28" y="54" width="64" height="8" rx="1" fill={WHITE} />
          {code === 'ind-autoroute-fin' && <RedSlash width={11} />}
        </g>
      );
    case 'ind-aire-pietonne':
      return (
        <g>
          <SquareFrame />
          <PedestrianGlyph x={50} y={60} fill={WHITE} scale={0.95} />
          <PedestrianGlyph x={74} y={70} fill={WHITE} scale={0.62} />
        </g>
      );
    case 'ind-sos':
      return (
        <g>
          <SquareFrame fill={WHITE} border={BLUE} outer={BLUE} />
          <path d="M44 38 C36 46 38 66 56 80 C70 90 80 86 84 78 L72 68 L64 74 C56 68 50 60 48 52 L56 46 Z" fill={INK} />
          <text x="64" y="76" textAnchor="middle" fill={INK} fontSize="14" fontWeight="800">SOS</text>
        </g>
      );
    case 'ind-secours':
      return (
        <g>
          <SquareFrame fill={WHITE} border={BLUE} outer={BLUE} />
          <rect x="48" y="28" width="24" height="64" fill={RED} />
          <rect x="28" y="48" width="64" height="24" fill={RED} />
        </g>
      );
    case 'ind-trottoir':
      return (
        <g>
          <SquareFrame />
          <MultiLineText text={label ?? ''} y={60} fontSize={14} fill={WHITE} lineHeight={16} />
        </g>
      );
    case 'ind-tunnel-entree':
    case 'ind-tunnel-sortie':
      return (
        <g>
          <SquareFrame />
          <path d="M32 88 L32 54 A28 28 0 0 1 88 54 L88 88 L72 88 L72 56 A12 12 0 0 0 48 56 L48 88 Z" fill={WHITE} />
          {code === 'ind-tunnel-sortie' && <RedSlash width={11} />}
        </g>
      );
    case 'ind-info':
      return (
        <g>
          <SquareFrame fill={WHITE} border={BLUE} outer={BLUE} />
          <circle cx="60" cy="36" r="8" fill={INK} />
          <rect x="52" y="50" width="16" height="36" rx="4" fill={INK} />
        </g>
      );
    case 'ind-station-service':
      return (
        <g>
          <SquareFrame fill={WHITE} border={BLUE} outer={BLUE} />
          <rect x="40" y="34" width="30" height="52" rx="4" fill={INK} />
          <rect x="46" y="42" width="18" height="14" rx="1" fill={WHITE} />
          <path d="M70 46 L82 46 L82 76 Q82 82 76 82" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </g>
      );

    // === BALISES ===
    case 'balise-virage':
      return (
        <g>
          <rect x="44" y="18" width="32" height="86" rx="4" fill={WHITE} stroke={INK} strokeWidth="3" />
          <rect x="44" y="30" width="32" height="18" fill={RED} />
          <rect x="44" y="18" width="32" height="8" rx="2" fill={RED} />
        </g>
      );
    case 'balise-virage-tres-dangereux':
      return (
        <g>
          <rect x="10" y="36" width="100" height="48" rx="4" fill={BLUE} stroke={INK} strokeWidth="2.5" />
          <path d="M36 42 L22 60 L36 78" fill="none" stroke={WHITE} strokeWidth="10" strokeLinecap="square" />
          <path d="M62 42 L48 60 L62 78" fill="none" stroke={WHITE} strokeWidth="10" strokeLinecap="square" />
          <path d="M88 42 L74 60 L88 78" fill="none" stroke={WHITE} strokeWidth="10" strokeLinecap="square" />
        </g>
      );
    case 'balise-chevrons-rouges':
      return (
        <g>
          <rect x="10" y="36" width="100" height="48" rx="4" fill={WHITE} stroke={RED} strokeWidth="3" />
          <path d="M28 42 L42 60 L28 78" fill="none" stroke={RED} strokeWidth="10" strokeLinecap="square" />
          <path d="M54 42 L68 60 L54 78" fill="none" stroke={RED} strokeWidth="10" strokeLinecap="square" />
          <path d="M80 42 L94 60 L80 78" fill="none" stroke={RED} strokeWidth="10" strokeLinecap="square" />
        </g>
      );
    case 'balise-musoir':
      return (
        <g>
          <polygon points="60,20 100,52 100,96 20,96 20,52" fill={GREEN} stroke={INK} strokeWidth="3" />
          <polygon points="54,38 54,84 30,61" fill={WHITE} />
          <polygon points="66,38 66,84 90,61" fill={WHITE} />
        </g>
      );
    case 'balise-intersection':
      return (
        <g>
          <polygon points="60,18 76,34 76,104 44,104 44,34" fill={WHITE} stroke={INK} strokeWidth="3" />
          <rect x="44" y="42" width="32" height="14" fill={RED} />
        </g>
      );
    case 'balise-tete-ilot':
      return (
        <g>
          <rect x="20" y="28" width="80" height="64" rx="10" fill={BLUE} stroke={INK} strokeWidth="3" />
          <path d="M36 42 L74 74" stroke={WHITE} strokeWidth="12" strokeLinecap="round" />
          <polygon points="84,82 58,78 78,56" fill={WHITE} />
        </g>
      );
    case 'balise-manche-air':
      return (
        <g>
          <line x1="28" y1="24" x2="28" y2="104" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <polygon points="28,28 96,38 96,52 28,60" fill={RED} stroke={INK} strokeWidth="2" />
          <polygon points="44,30 58,32 58,56 44,58" fill={WHITE} />
          <polygon points="72,34 84,36 84,54 72,55" fill={WHITE} />
        </g>
      );

    // === SIGNAUX TEMPORAIRES ===
    case 'temp-travaux':
      return (
        <g>
          <TriangleFrame fill={YELLOW} />
          <circle cx="58" cy="52" r="5" fill={INK} />
          <path d="M54 58 L64 62 L56 80 L48 80 Z" fill={INK} />
          <line x1="60" y1="68" x2="72" y2="82" stroke={INK} strokeWidth="3.5" />
          <path d="M62 88 L82 88 L74 76 Z" fill={INK} />
        </g>
      );
    case 'temp-bouchon':
      return (
        <g>
          <TriangleFrame fill={YELLOW} />
          <CarGlyph x={60} y={56} scale={0.56} />
          <CarGlyph x={48} y={78} scale={0.56} />
          <CarGlyph x={72} y={78} scale={0.56} />
        </g>
      );
    case 'temp-autres-dangers':
      return (
        <g>
          <g transform="translate(0,-6) scale(0.9) translate(6.6,0)">
            <TriangleFrame fill={YELLOW} />
            <rect x="55" y="42" width="10" height="28" rx="4" fill={INK} />
            <circle cx="60" cy="80" r="6" fill={INK} />
          </g>
          {label && (
            <g>
              <rect x="34" y="92" width="52" height="18" rx="3" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
              <MultiLineText text={label} y={101} fontSize={13} />
            </g>
          )}
        </g>
      );
    case 'temp-feux':
      return (
        <g>
          <TriangleFrame fill={YELLOW} />
          <rect x="51" y="44" width="18" height="44" rx="4" fill={INK} />
          <circle cx="60" cy="52" r="5" fill={RED} />
          <circle cx="60" cy="66" r="5" fill={YELLOW} />
          <circle cx="60" cy="80" r="5" fill={GREEN} />
        </g>
      );
    case 'temp-accident':
      return (
        <g>
          <TriangleFrame fill={YELLOW} />
          <g transform="translate(60,72) rotate(-25)">
            <CarGlyph x={0} y={0} scale={0.95} />
          </g>
        </g>
      );
    case 'temp-gravillons':
      return (
        <g>
          <TriangleFrame fill={YELLOW} />
          <CarGlyph x={48} y={66} scale={0.7} />
          <circle cx="66" cy="78" r="2.5" fill={INK} />
          <circle cx="72" cy="70" r="2.5" fill={INK} />
          <circle cx="78" cy="80" r="2.5" fill={INK} />
          <circle cx="70" cy="86" r="2.5" fill={INK} />
        </g>
      );
    case 'temp-cone':
      return (
        <g>
          <polygon points="60,20 84,92 36,92" fill={RED} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="52,44 68,44 73,58 47,58" fill={WHITE} />
          <polygon points="44,70 76,70 80,82 40,82" fill={WHITE} />
          <rect x="28" y="90" width="64" height="12" rx="2" fill={RED} stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case 'temp-barrage':
      return (
        <g>
          <line x1="28" y1="74" x2="22" y2="98" stroke={INK} strokeWidth="4" />
          <line x1="92" y1="74" x2="98" y2="98" stroke={INK} strokeWidth="4" />
          <rect x="16" y="34" width="88" height="16" fill={WHITE} stroke={INK} strokeWidth="2.5" />
          <rect x="16" y="34" width="22" height="16" fill={RED} />
          <rect x="60" y="34" width="22" height="16" fill={RED} />
          <rect x="16" y="58" width="88" height="16" fill={WHITE} stroke={INK} strokeWidth="2.5" />
          <rect x="38" y="58" width="22" height="16" fill={RED} />
          <rect x="82" y="58" width="22" height="16" fill={RED} />
        </g>
      );
    case 'temp-deviation':
      return (
        <g>
          <rect x="12" y="24" width="96" height="72" rx="8" fill={YELLOW} stroke={INK} strokeWidth="4" />
          <path d="M38 82 L38 48 L72 48" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="84,48 68,38 68,58" fill={INK} />
          <MultiLineText text="Déviation 500m" y={84} fontSize={12} />
        </g>
      );
    case 'temp-fin-deviation':
      return (
        <g>
          <rect x="12" y="38" width="96" height="44" rx="8" fill={YELLOW} stroke={INK} strokeWidth="4" />
          <MultiLineText text="DÉVIATION" y={61} fontSize={20} />
          <line x1="18" y1="80" x2="102" y2="40" stroke={RED} strokeWidth="8" />
        </g>
      );

    // === PRIORITÉ / FEUX / AGENT ===
    case 'prio-droite-intersection':
      return (
        <g>
          <TriangleFrame />
          <line x1="46" y1="54" x2="74" y2="82" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <line x1="74" y1="54" x2="46" y2="82" stroke={INK} strokeWidth="9" strokeLinecap="round" />
        </g>
      );
    case 'prio-passage-route-prioritaire':
      return (
        <g>
          <polygon points="60,8 112,60 60,112 8,60" fill={WHITE} stroke={INK} strokeWidth="4" />
          <polygon points="60,26 94,60 60,94 26,60" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case 'prio-ceder-passage':
      return <TriangleFrame inverted />;
    case 'prio-stop':
      return (
        <g>
          <polygon points="38,10 82,10 110,38 110,82 82,110 38,110 10,82 10,38" fill={RED} stroke={WHITE} strokeWidth="5" />
          <MultiLineText text="STOP" y={62} fontSize={36} fill={WHITE} />
        </g>
      );
    case 'lum-feu-vert':
    case 'lum-feu-jaune':
    case 'lum-feu-rouge':
      return (
        <g>
          <rect x="38" y="10" width="44" height="100" rx="12" fill={INK} stroke="#484E56" strokeWidth="3" />
          <circle cx="60" cy="32" r="12" fill={code === 'lum-feu-rouge' ? RED : '#3A2326'} />
          <circle cx="60" cy="60" r="12" fill={code === 'lum-feu-jaune' ? YELLOW : '#3D351E'} />
          <circle cx="60" cy="88" r="12" fill={code === 'lum-feu-vert' ? GREEN : '#1E3A2C'} />
        </g>
      );
    case 'gest-agent-profil':
      return (
        <g>
          <circle cx="60" cy="60" r="52" fill="#E6E1D4" stroke={INK} strokeWidth="2.5" />
          <circle cx="62" cy="30" r="9" fill="#6D4C41" />
          <rect x="52" y="20" width="22" height="7" rx="2" fill={BLUE} />
          <rect x="52" y="40" width="18" height="32" rx="4" fill={YELLOW} stroke={INK} strokeWidth="2" />
          <line x1="56" y1="48" x2="28" y2="48" stroke={YELLOW} strokeWidth="8" strokeLinecap="round" />
          <line x1="28" y1="48" x2="28" y2="38" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <rect x="53" y="72" width="14" height="28" rx="3" fill={BLUE} />
        </g>
      );
    case 'gest-agent-face-dos':
      return (
        <g>
          <circle cx="60" cy="60" r="52" fill="#E6E1D4" stroke={INK} strokeWidth="2.5" />
          <circle cx="60" cy="30" r="9" fill="#6D4C41" />
          <rect x="48" y="19" width="24" height="8" rx="2" fill={BLUE} />
          <rect x="46" y="40" width="28" height="32" rx="4" fill={BLUE} />
          <line x1="46" y1="48" x2="24" y2="40" stroke={BLUE} strokeWidth="8" strokeLinecap="round" />
          <line x1="74" y1="48" x2="96" y2="40" stroke={BLUE} strokeWidth="8" strokeLinecap="round" />
          <rect x="48" y="72" width="10" height="28" rx="2" fill={INK} />
          <rect x="62" y="72" width="10" height="28" rx="2" fill={INK} />
        </g>
      );
    default:
      return (
        <g>
          <SquareFrame fill={WHITE} border={INK} outer={INK} />
          <MultiLineText text={sign.nom.slice(0, 12)} y={60} fontSize={14} />
        </g>
      );
  }
}
