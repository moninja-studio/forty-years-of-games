/**
 * رسمة غلاف اللعبة (SVG مسطح بحد حبر). لكل نوع تكوين ينعرف من بعيد حتى بدون لون:
 *   سباق   = طريق يضيق للأفق وسيارة من ورا.
 *   مغامرة = معلم واحد كبير بالنص (قلعة، سفينة، نخلة) فوق أرض.
 *   ألغاز  = شكل هندسي على مربعات، بدون أفق.
 *   إيقاع  = طبلة كبيرة تحت بالنص، والمكان وراها.
 *   أدوار  = البطل من ورا بالنص (غترة وعقال وبشت) يطالع المكان، وغرضه جنبه.
 * وش ينرسم بالضبط يحدده coverSpec.ts من اسم اللعبة.
 *
 * مربع الرسم 100×100، والمهم كله بين 14 و86 لأن الغلاف يقص الأطراف حسب مقاسه.
 */
import { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Genre } from '../engine/run';
import {
  coverSpec, type BeatExtra, type BeatView, type CoverSpec, type PuzzleExtra, type PuzzleView, type QuestExtra, type QuestView, type RaceExtra, type RaceView,
  type RoleExtra, type RoleView,
} from './coverSpec';
import { COVER_TONES, FONTS, PALETTE, type CoverTone } from './theme';

const INK = PALETTE.ink;
const WHITE = PALETTE.white;
/** حد حبر على الأشكال المهمة. */
const EDGE = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const PEN = { fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

type Tone = CoverTone;

/** خط سميك بحد حبر: طبقتين فوق بعض. */
function Tube({ d, color, w }: { d: string; color: string; w: number }) {
  return (
    <>
      <Path d={d} {...PEN} stroke={INK} strokeWidth={w + 5} />
      <Path d={d} {...PEN} stroke={color} strokeWidth={w} />
    </>
  );
}

function starPath(cx: number, cy: number, r: number, points = 5, inner = 0.45): string {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const q = i % 2 === 0 ? r : r * inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    d += `${i === 0 ? 'M' : 'L'}${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}z`;
}

/** نخلة: جذعها يبدأ من (x,y). */
function Palm({ x, y, h, tone }: { x: number; y: number; h: number; tone: Tone }) {
  const tx = x - h * 0.08;
  const ty = y - h;
  const leaf = (dx: number, dy: number) => `M${tx} ${ty}Q${tx + dx * 0.55} ${ty + dy - 9} ${tx + dx} ${ty + dy + 4}`;
  return (
    <>
      <Tube d={`M${x} ${y}Q${x + h * 0.1} ${y - h * 0.5} ${tx} ${ty}`} color={tone.light} w={3} />
      {[leaf(-17, 3), leaf(17, 3), leaf(-11, -7), leaf(11, -7)].map((d) => (
        <Path key={d} d={d} {...PEN} stroke={INK} strokeWidth={7.5} />
      ))}
      {[leaf(-17, 3), leaf(17, 3), leaf(-11, -7), leaf(11, -7)].map((d) => (
        <Path key={d} d={d} {...PEN} stroke={tone.far} strokeWidth={3} />
      ))}
    </>
  );
}

// ----- سباق -----

const HORIZON = 52;

const RACE_BACK: Record<RaceView, (t: Tone) => ReactNode> = {
  desert: (t) => (
    <>
      <Path d="M-5 54V45Q16 34 34 44T68 41T105 40V54z" fill={t.far} />
      <Path d="M18 54V33M18 46H10V39M18 43H26V36" {...PEN} stroke={INK} strokeWidth={5.5} />
    </>
  ),
  night: (t) => (
    <>
      <Path d="M-5 54V40H8V32H19V42H27V36H36V54zM62 54V38H71V28H81V40H90V34H105V54z" fill={t.far} />
      <Path d="M12 37h3M12 42h3M74 33h3M74 38h3M85 44h3M30 41h2" stroke={t.light} strokeWidth={2.4} />
      <Path d={`${starPath(20, 20, 3.4)}${starPath(50, 16, 2.6)}${starPath(84, 20, 3)}`} fill={t.pop} />
    </>
  ),
  dunes: (t) => (
    <>
      <Path d="M-6 54Q18 14 46 38Q56 48 70 54z" fill={t.far} />
      <Path d="M36 54Q74 16 106 42V54z" fill={t.deep} />
      <Path d="M8 34Q22 24 34 31" {...PEN} stroke={t.light} strokeWidth={2} opacity={0.7} />
    </>
  ),
  mountain: (t) => (
    <>
      <Path d="M-8 54L20 19L41 44L61 24L104 54z" fill={t.far} />
      <Path d="M20 19L10 31.5L16 30L20 34L25 29L29 31zM61 24L52 32L58 31.5L62 35L66 30L71 31z" fill={t.light} />
    </>
  ),
  coast: (t) => (
    <>
      <Rect x={-5} y={40} width={110} height={14} fill={t.far} />
      <Path d="M4 45q5-4 10 0M22 48.5q5-4 10 0M66 45q5-4 10 0M84 49q5-4 10 0" {...PEN} stroke={t.light} strokeWidth={2} />
      <Path d="M40 40l3-9 9 9z" fill={WHITE} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
    </>
  ),
  valley: (t) => (
    <>
      <Path d="M-5 54V12H14L19 24H25L28 38L37 44V54zM105 54V12H88L82 22H76L73 36L64 44V54z" fill={t.far} />
      <Path d="M-5 24H12M-5 35H20M104 24H86M104 35H79" stroke={t.deep} strokeWidth={2.4} />
    </>
  ),
  storm: (t) => (
    <>
      <Path d="M18 34a9.5 9.5 0 0 1 2-18a14 14 0 0 1 26-3a11 11 0 0 1 17 6a9 9 0 0 1 2 15z" fill={t.far} />
      <Path d="M12 40l-4 9M24 40l-4 9M70 38l-4 9M82 38l-4 9" {...PEN} stroke={t.light} strokeWidth={2.4} />
      <Path d="M44 30L33 45h8l-4 11 16-17h-9l5-9z" fill={t.pop} {...EDGE} strokeWidth={2} />
    </>
  ),
  dawn: (t) => (
    <>
      <Path d="M50 26V15M30 33L22 25M70 33L78 25M22 47L12 43M78 47L88 43" {...PEN} stroke={t.light} strokeWidth={3} />
      <Circle cx={50} cy={54} r={21} fill={t.pop} />
      <Path d="M-5 54V48Q14 42 30 50V54zM105 54V46Q86 42 70 50V54z" fill={t.far} />
    </>
  ),
};

const RACE_EXTRAS: Record<RaceExtra, (t: Tone) => ReactNode> = {
  bolt: (t) => <Path d="M20 56L9 72h7l-4 12 15-17h-8l5-11z" fill={t.pop} {...EDGE} strokeWidth={2.2} />,
  flag: () => (
    <>
      <Path d="M14 84V52" {...EDGE} strokeWidth={3} />
      <Rect x={14} y={51} width={20} height={14} fill={WHITE} {...EDGE} strokeWidth={2} />
      <Path d="M14 51h5v4.7h-5zM24 51h5v4.7h-5zM19 55.7h5v4.7h-5zM29 55.7h5v4.7h-5zM14 60.3h5V65h-5zM24 60.3h5V65h-5z" fill={INK} />
    </>
  ),
  dust: (t) => (
    <G fill={t.light} stroke={INK} strokeWidth={1.8}>
      <Circle cx={13} cy={80} r={7} />
      <Circle cx={22} cy={84} r={5} />
      <Circle cx={87} cy={80} r={7} />
      <Circle cx={79} cy={84} r={5} />
    </G>
  ),
  wheel: (t) => (
    <>
      <Circle cx={18} cy={73} r={12} fill={INK} />
      <Circle cx={18} cy={73} r={6.5} fill={t.light} />
      <Path d="M18 67v12M12 73h12" stroke={INK} strokeWidth={2} />
    </>
  ),
  wind: (t) => (
    <Path d="M8 26H33a5 5 0 1 0-5-5M4 34H22M66 20H86a4.5 4.5 0 1 0-4.5-4.5" {...PEN} stroke={t.light} strokeWidth={3} />
  ),
  sign: (t) => (
    <>
      <Path d="M16 84V60" {...EDGE} strokeWidth={3} />
      <Path d="M16 48L27 59L16 70L5 59z" fill={t.light} {...EDGE} strokeWidth={2.2} />
      <Path d="M16 64V55M12.5 58L16 54.5L19.5 58" {...PEN} stroke={INK} strokeWidth={2.2} />
    </>
  ),
  // بوابة انطلاق فوق الطريق
  rally: () => (
    <>
      <Path d="M29 67V40M71 67V40" {...EDGE} strokeWidth={3.4} />
      <Rect x={25} y={31} width={50} height={11} fill={WHITE} {...EDGE} strokeWidth={2.4} />
      <Path d="M25 31h6.25v5.5h-6.25zM37.5 31h6.25v5.5h-6.25zM50 31h6.25v5.5h-6.25zM62.5 31h6.25v5.5h-6.25zM31.25 36.5h6.25V42h-6.25zM43.75 36.5h6.25V42h-6.25zM56.25 36.5h6.25V42h-6.25zM68.75 36.5h6.25V42h-6.25z" fill={INK} />
    </>
  ),
  turn: (t) => (
    <>
      <Path d="M12 84V72M26 84V72" {...EDGE} strokeWidth={2.6} />
      <Rect x={5} y={58} width={28} height={15} rx={2} fill={t.light} {...EDGE} strokeWidth={2.2} />
      <Path d="M10 61.5l4 4-4 4M17.5 61.5l4 4-4 4M25 61.5l4 4-4 4" {...PEN} stroke={INK} strokeWidth={2.6} />
    </>
  ),
};

function RaceScene({ view, extra, shift, flip, number, tone: t }: { view: RaceView; extra: RaceExtra; shift: number; flip: boolean; number: number; tone: Tone }) {
  // سيارة غامقة لبعض الألعاب، بس مو على الدرجة الغامقة: تضيع على الرف
  const darkCar = number % 4 === 3 && t !== COVER_TONES.racing[1];
  const sky = view !== 'dawn' && view !== 'storm' && view !== 'valley';
  const curve = extra === 'turn';
  const cx = 53 + shift * 6;
  return (
    <>
      <Rect width={100} height={100} fill={t.sky} />
      {sky && view !== 'night' && <Circle cx={50 + (shift || 1) * 24} cy={24} r={9} fill={t.pop} />}
      {view === 'night' && <Path d="M66 12a11 11 0 1 0 9 18a9 9 0 0 1-9-18z" fill={t.pop} />}
      {RACE_BACK[view](t)}
      <Rect y={HORIZON} width={100} height={50} fill={t.ground} />
      {/* الطريق يضيق للأفق */}
      <G transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        {curve ? (
          <>
            <Path d={`M66 ${HORIZON}C50 60 10 70 2 102H98C92 82 70 66 73 ${HORIZON}z`} fill={INK} />
            <Path d="M69 54C64 60 56 66 53 74M50 80L49 92" {...PEN} stroke={t.light} strokeWidth={2.4} strokeDasharray="6 5" />
          </>
        ) : (
          <>
            <Path d={`M46 ${HORIZON}H54L98 102H2z`} fill={INK} />
            <Path d={`M46 ${HORIZON}L2 102M54 ${HORIZON}L98 102`} stroke={t.light} strokeWidth={2.4} />
            <Path d="M49.5 55h1l.5 4h-2zM48.8 62h2.4l.8 6h-4zM47.5 72h5l1.2 8h-7.4z" fill={t.light} />
          </>
        )}
      </G>
      {RACE_EXTRAS[extra](t)}
      {/* السيارة من ورا */}
      <G transform={`translate(${cx} 86)`}>
        <Path d="M-22-5h9V3h-9zM13-5h9V3h-9z" fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        <Path d="M-23-3v-11q0-4 4-5l4-11q1-3 5-3h20q4 0 5 3l4 11q4 1 4 5v11z" fill={darkCar ? t.far : [WHITE, t.light, t.pop, WHITE][number % 4]} {...EDGE} />
        <Path d="M-12.5-20l3-8.5h19l3 8.5z" fill={INK} />
        <Path d="M-9.5-22l2-4.5h5l-2 4.5z" fill={t.light} />
        <Path d="M-20-14.5h7v4.5h-7zM13-14.5h7v4.5h-7z" fill={darkCar ? t.light : t.far} stroke={INK} strokeWidth={1.4} />
        <Rect x={-8} y={-14} width={16} height={8} rx={1.5} fill={WHITE} stroke={INK} strokeWidth={1.4} />
        <SvgText x={0} y={-7.4} fontSize={8} fontFamily={FONTS.display} textAnchor="middle" fill={INK}>
          {number}
        </SvgText>
      </G>
    </>
  );
}

// ----- مغامرة -----

const GROUND = 76;

const Hills = ({ t }: { t: Tone }) => <Path d="M-5 80V58Q16 44 36 56T74 50T105 54V80z" fill={t.far} />;
const Land = ({ t }: { t: Tone }) => <Path d={`M-5 102V${GROUND}Q50 ${GROUND - 8} 105 ${GROUND}V102z`} fill={t.ground} />;
const Sea = ({ t }: { t: Tone }) => (
  <>
    <Rect x={-5} y={68} width={110} height={36} fill={t.ground} />
    <Path d="M4 74q5-4 10 0t10 0M72 73q5-4 10 0t10 0M34 90q5-4 10 0t10 0M8 86q5-4 10 0M78 87q5-4 10 0" {...PEN} stroke={t.light} strokeWidth={2} />
  </>
);

const QUEST_VIEWS: Record<QuestView, (t: Tone) => ReactNode> = {
  castle: (t) => (
    <>
      <Hills t={t} />
      <Land t={t} />
      <Path d="M34 75V46h6v5h6v-5h8v5h6v-5h6v29z" fill={t.light} {...EDGE} />
      <Path d="M22 76V37h14v39zM64 76V37h14v39z" fill={WHITE} {...EDGE} />
      <Path d="M19 38L29 20L39 38zM61 38L71 20L81 38z" fill={t.deep} {...EDGE} />
      <Path d="M43 75V65a7 7 0 0 1 14 0V75z" fill={INK} />
      <Path d="M29 45v6M71 45v6" {...PEN} stroke={INK} strokeWidth={3.4} />
    </>
  ),
  island: (t) => (
    <>
      <Path d="M4 68L18 52L32 68zM82 68L92 58L103 68z" fill={t.far} />
      <Sea t={t} />
      <Path d="M16 80Q50 50 84 80Q50 88 16 80z" fill={t.light} {...EDGE} />
      <Palm x={54} y={68} h={36} tone={t} />
    </>
  ),
  oasis: (t) => (
    <>
      <Hills t={t} />
      <Land t={t} />
      <Palm x={30} y={78} h={38} tone={t} />
      <Palm x={72} y={78} h={48} tone={t} />
      <Ellipse cx={50} cy={82} rx={30} ry={6.5} fill={t.pop} {...EDGE} />
      <Path d="M36 81h12M54 84h9" {...PEN} stroke={t.far} strokeWidth={2} />
    </>
  ),
  cave: (t) => (
    <>
      <Hills t={t} />
      <Path d="M6 80L17 46L33 26L58 20L80 38L94 80z" fill={t.light} {...EDGE} />
      <Path d="M33 26L38 40L28 52M58 20L62 32M80 38L72 50" {...PEN} stroke={t.far} strokeWidth={3} />
      <Land t={t} />
      <Path d="M31 78V62a19 20 0 0 1 38 0V78z" fill={INK} />
      <Circle cx={43} cy={62} r={3.4} fill={WHITE} />
      <Circle cx={56} cy={62} r={3.4} fill={WHITE} />
    </>
  ),
  tower: (t) => (
    <>
      <Hills t={t} />
      <Land t={t} />
      <Path d="M36 78L41 36H59L64 78z" fill={t.light} {...EDGE} />
      <Path d="M38.5 60L60.5 48L62 58L37.2 71z" fill={t.far} />
      <Path d="M36 78L41 36H59L64 78z" {...EDGE} fill="none" />
      <Path d="M35 37V24h6v5h6v-5h6v5h6v-5h6v13z" fill={WHITE} {...EDGE} />
      <Path d="M46 78V70a4 4 0 0 1 8 0V78zM47.5 45h5v7h-5z" fill={INK} />
    </>
  ),
  ship: (t) => (
    <>
      <Path d="M-5 68V62Q14 56 28 68zM105 68V60Q88 58 78 68z" fill={t.far} />
      <Path d="M48 62V16" {...EDGE} strokeWidth={4} />
      <Path d="M51 18Q84 34 82 60H51z" fill={WHITE} {...EDGE} />
      <Path d="M45 28Q24 42 22 60H45z" fill={t.pop} {...EDGE} />
      <Path d="M12 60H90L78 80H26z" fill={t.deep} {...EDGE} />
      <Path d="M22 67H82" stroke={t.light} strokeWidth={2.6} />
      <G transform="translate(0 8)">
        <Sea t={t} />
      </G>
    </>
  ),
  // أعمدة مكسورة: عمودين واقفين فوقهم حجر، وعمودين طاح نصهم، وقطعة على الأرض
  ruins: (t) => (
    <>
      <Hills t={t} />
      <Land t={t} />
      <Path d="M27 36h7.5v33H27zM40 36h7.5v33H40z" fill={WHITE} {...EDGE} strokeWidth={2.2} />
      <Path d="M54 69V50l2.6 3 2.4-4 2.5 3.5V69zM67 69V60l2.4-3 2.6 3.5 2.5-2V69z" fill={WHITE} {...EDGE} strokeWidth={2.2} />
      <Path d="M22 36v-8h27l-2 3.5 5 1.5-3 3z" fill={t.light} {...EDGE} />
      <Path d="M18 78h64v-4.5H18zM23 73.5h54V69H23z" fill={t.light} {...EDGE} strokeWidth={2.2} />
      <Path d="M15 82h15v7.5H15a3.75 3.75 0 0 1 0-7.5z" fill={WHITE} {...EDGE} strokeWidth={2.2} />
    </>
  ),
  forest: (t) => (
    <>
      <Hills t={t} />
      <Land t={t} />
      <Path d="M20 80V70M80 80V70M50 84V72" {...EDGE} strokeWidth={6} />
      <Path d="M20 34L34 56H28L38 74H2L12 56H6zM80 30L94 54H88L98 74H62L72 54H66z" fill={t.far} {...EDGE} />
      <Path d="M50 16L66 40H59L72 62H64L74 80H26L36 62H28L41 40H34z" fill={t.light} {...EDGE} />
    </>
  ),
};

const QUEST_EXTRAS: Record<QuestExtra, (t: Tone) => ReactNode> = {
  keyhole: (t) => (
    <>
      <Circle cx={82} cy={78} r={10.5} fill={t.pop} {...EDGE} />
      <Path d="M82 72a3.7 3.7 0 0 0-2 6.7L78.5 84h7L84 78.7A3.7 3.7 0 0 0 82 72z" fill={INK} />
    </>
  ),
  chest: (t) => (
    <>
      <Path d="M68 74a11 8 0 0 1 22 0z" fill={t.pop} {...EDGE} strokeWidth={2.4} />
      <Rect x={68} y={74} width={22} height={12} fill={t.far} {...EDGE} strokeWidth={2.4} />
      <Rect x={76.5} y={71.5} width={5} height={7} rx={1} fill={INK} />
    </>
  ),
  shield: (t) => (
    <>
      <Path d="M71 66h20v9q0 9-10 13q-10-4-10-13z" fill={t.pop} {...EDGE} />
      <Path d={starPath(81, 76, 6)} fill={INK} />
    </>
  ),
  walker: (t) => (
    <>
      <Path d="M88 88V66" {...EDGE} strokeWidth={2.4} />
      <Path d="M72 88L75 73q4-4 8 0l3 15z" fill={t.pop} {...EDGE} strokeWidth={2.4} />
      <Circle cx={79} cy={67} r={4.8} fill={t.light} {...EDGE} strokeWidth={2.4} />
    </>
  ),
  trail: (t) => (
    <>
      <Path d="M12 90Q28 80 44 85T74 82" {...PEN} stroke={t.pop} strokeWidth={3.2} strokeDasharray="5 6" />
      <Path d="M80 76l8 8M88 76l-8 8" {...PEN} stroke={INK} strokeWidth={7} />
      <Path d="M80 76l8 8M88 76l-8 8" {...PEN} stroke={t.pop} strokeWidth={3.4} />
    </>
  ),
  steps: (t) => (
    <G fill={t.pop} stroke={INK} strokeWidth={1.4}>
      <Ellipse cx={66} cy={81} rx={3} ry={1.8} />
      <Ellipse cx={74} cy={84.5} rx={3.4} ry={2} />
      <Ellipse cx={80} cy={80} rx={3.4} ry={2} />
      <Ellipse cx={89} cy={83.5} rx={3.8} ry={2.2} />
    </G>
  ),
  gate: (t) => (
    <>
      <Path d="M-5-5H105V105H-5zM13 105V46a37 34 0 0 1 74 0V105z" fillRule="evenodd" fill={t.deep} {...EDGE} strokeWidth={3} />
      <Path d="M7 34l4-8M93 34l-4-8M5 56h6M95 56h-6M5 76h6M95 76h-6" {...PEN} stroke={t.far} strokeWidth={2.4} />
    </>
  ),
  sparks: (t) => (
    <Path
      d={`${starPath(16, 24, 9, 4, 0.3)}${starPath(86, 20, 7, 4, 0.3)}${starPath(88, 52, 6, 4, 0.3)}`}
      fill={t.pop}
      stroke={INK}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  ),
};

function QuestScene({ view, extra, shift, flip, tone: t }: { view: QuestView; extra: QuestExtra; shift: number; flip: boolean; tone: Tone }) {
  return (
    <>
      <Rect width={100} height={100} fill={t.sky} />
      {extra !== 'sparks' && <Circle cx={shift > 0 ? 88 : 12} cy={22} r={8} fill={t.pop} />}
      {QUEST_VIEWS[view](t)}
      <G transform={flip && extra !== 'gate' ? 'translate(100 0) scale(-1 1)' : undefined}>{QUEST_EXTRAS[extra](t)}</G>
    </>
  );
}

// ----- ألغاز -----

/** مكعب بزاوية: s نص عرضه. */
function Cube({ x, y, s, t }: { x: number; y: number; s: number; t: Tone }) {
  const h = s * 0.55;
  return (
    <>
      <Path d={`M${x} ${y - h}L${x + s} ${y}L${x} ${y + h}L${x - s} ${y}z`} fill={t.light} {...EDGE} />
      <Path d={`M${x - s} ${y}L${x} ${y + h}V${y + h + s}L${x - s} ${y + s}z`} fill={t.ground} {...EDGE} />
      <Path d={`M${x + s} ${y}L${x} ${y + h}V${y + h + s}L${x + s} ${y + s}z`} fill={t.deep} {...EDGE} />
    </>
  );
}

const PIECE =
  'M3 8.6c0-.7.5-1.2 1.2-1.2h3.6c.5 0 .7-.5.5-.9a2.9 2.9 0 1 1 5.2 0c-.2.4 0 .9.5.9h3c.7 0 1.2.5 1.2 1.2v2.8c0 .5.5.7.9.5a2.9 2.9 0 1 1 0 5.2c-.4-.2-.9 0-.9.5v2.6c0 .7-.5 1.2-1.2 1.2H4.2c-.7 0-1.2-.5-1.2-1.2z';

const Door = ({ x, fill, open = false }: { x: number; fill: string; open?: boolean }) => (
  <>
    <Path d={`M${x} 76V40a10 12 0 0 1 20 0V76z`} fill={open ? INK : fill} {...EDGE} />
    {open ? <Path d={`M${x} 76V32L${x + 9} 40V82z`} fill={fill} {...EDGE} strokeWidth={2.2} /> : <Circle cx={x + 15} cy={57} r={1.8} fill={INK} />}
  </>
);

const PUZZLE_VIEWS: Record<PuzzleView, (t: Tone) => ReactNode> = {
  piece: (t) => (
    <>
      <G transform="translate(12 10) scale(3.3)">
        <Path d={PIECE} fill={t.light} stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />
      </G>
    </>
  ),
  maze: (t) => (
    <>
      <Rect x={20} y={20} width={60} height={60} rx={3} fill={t.light} {...EDGE} strokeWidth={4} />
      <Path d="M35 20V50H50M50 35H65V50M80 65H65M35 80V65H50V80M20 65H22M65 35V20" {...PEN} stroke={INK} strokeWidth={4} />
      <Circle cx={27.5} cy={28} r={4} fill={t.ground} stroke={INK} strokeWidth={1.6} />
      <Path d={starPath(72.5, 73, 5)} fill={t.ground} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
    </>
  ),
  cubes: (t) => (
    <>
      <Cube x={32} y={52} s={17} t={t} />
      <Cube x={68} y={52} s={17} t={t} />
      <Cube x={50} y={27} s={17} t={t} />
    </>
  ),
  key: (t) => (
    <G transform="rotate(-32 50 50)">
      <Tube d="M44 50H86M72 50V61M82 50V59" color={t.light} w={6} />
      <Circle cx={29} cy={50} r={14} fill="none" stroke={INK} strokeWidth={12} />
      <Circle cx={29} cy={50} r={14} fill="none" stroke={t.light} strokeWidth={7} />
    </G>
  ),
  box: (t) => (
    <>
      <Path d="M20 46L50 58V84L20 72z" fill={t.ground} {...EDGE} />
      <Path d="M80 46L50 58V84L80 72z" fill={t.light} {...EDGE} />
      <Path d="M20 46L50 34L80 46L50 58z" fill={INK} {...EDGE} />
      <Path d="M20 46L8 36L38 25L50 34zM80 46L92 36L62 25L50 34z" fill={t.pop} {...EDGE} />
      <Path d={starPath(50, 24, 9)} fill={t.light} {...EDGE} strokeWidth={2.2} />
    </>
  ),
  rings: (t) => (
    <>
      {([[35, 40, t.light], [65, 40, t.ground], [50, 63, t.pop]] as const).map(([x, y, c]) => (
        <G key={x}>
          <Circle cx={x} cy={y} r={18} fill="none" stroke={INK} strokeWidth={11} />
          <Circle cx={x} cy={y} r={18} fill="none" stroke={c} strokeWidth={6} />
        </G>
      ))}
    </>
  ),
  sort: (t) => (
    <>
      <Rect x={18} y={18} width={64} height={64} rx={5} fill={t.deep} {...EDGE} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        // الخانة الفاضية تحت على اليسار، والقطعة اللي جنبها تنزلق لها
        const x = 22 + (2 - (i % 3)) * 19 - (i === 7 ? 9 : 0);
        const y = 22 + Math.floor(i / 3) * 19;
        return <Rect key={i} x={x} y={y} width={17} height={17} rx={3} fill={i % 2 ? t.light : t.ground} stroke={INK} strokeWidth={2} />;
      })}
    </>
  ),
  threads: (t) => (
    <>
      <Tube d="M20 28C44 20 40 78 80 70" color={t.ground} w={4.5} />
      <Tube d="M20 72C50 82 46 20 80 30" color={t.light} w={4.5} />
      <Tube d="M20 50C38 50 60 52 80 50" color={t.pop} w={4.5} />
      <G fill={INK}>
        {[28, 50, 72].map((y) => (
          <Circle key={y} cx={19} cy={y} r={6.5} />
        ))}
        {[30, 50, 70].map((y) => (
          <Circle key={y} cx={81} cy={y} r={6.5} />
        ))}
      </G>
    </>
  ),
  doors: (t) => (
    <>
      <Rect y={76} width={100} height={26} fill={t.deep} />
      <Door x={12} fill={t.light} />
      <Door x={40} fill={t.pop} open />
      <Door x={68} fill={t.ground} />
    </>
  ),
};

/** لون الأرقام والحروف فوق المربعات: فاتح على الدرجة الغامقة، وغامق على الباقي. */
const markOn = (t: Tone) => (t === COVER_TONES.puzzle[1] ? t.light : t.deep);

/** أربع أماكن حول اللغز. */
const CORNERS = [[13, 23], [87, 21], [13, 79], [87, 80]] as const;

const PUZZLE_EXTRAS: Record<PuzzleExtra, (t: Tone, n: number) => ReactNode> = {
  none: () => null,
  mirror: (t) => (
    <>
      <Path d="M50 0V100" stroke={t.deep} strokeWidth={2} strokeDasharray="4 4" />
      {CORNERS.map(([x, y]) => (
        <Path key={`${x}-${y}`} d={`M${x} ${y - 10}L${x + 6.5} ${y}L${x} ${y + 10}L${x - 6.5} ${y}zM${x - 2} ${y + 2}L${x + 2} ${y - 4}`} fill={t.light} {...EDGE} strokeWidth={2} />
      ))}
    </>
  ),
  dots: (t) => (
    <>
      {CORNERS.map(([x, y], i) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={7.5} fill={[t.light, t.deep, t.ground, t.pop][i]} {...EDGE} strokeWidth={2} />
      ))}
    </>
  ),
  digits: (t, n) => (
    <>
      {CORNERS.map(([x, y], i) => (
        <SvgText key={`${x}-${y}`} x={x} y={y + 8} fontSize={24} fontFamily={FONTS.display} textAnchor="middle" fill={markOn(t)}>
          {(n + i * 3) % 10}
        </SvgText>
      ))}
    </>
  ),
  letters: (t, n) => (
    <>
      {CORNERS.map(([x, y], i) => (
        <SvgText key={`${x}-${y}`} x={x} y={y + 6} fontSize={22} fontFamily={FONTS.display} textAnchor="middle" fill={markOn(t)}>
          {'سصقعطوه'[(n + i * 2) % 7]}
        </SvgText>
      ))}
    </>
  ),
  shadow: () => null, // ينرسم ورا اللغز نفسه
  stars: (t) => (
    <Path d={CORNERS.map(([x, y], i) => starPath(x, y, i % 2 ? 7 : 9)).join('')} fill={t.light} {...EDGE} strokeWidth={2} />
  ),
  clocks: (t) => (
    <>
      {CORNERS.filter((_, i) => i === 1 || i === 2).map(([x, y]) => (
        <G key={x}>
          <Circle cx={x} cy={y} r={10} fill={t.light} {...EDGE} />
          <Path d={`M${x} ${y - 6}V${y}L${x + 4.5} ${y + 2.5}`} {...PEN} stroke={INK} strokeWidth={2.4} />
        </G>
      ))}
    </>
  ),
  glass: (t) => (
    <Path d="M0 0H26L4 34zM100 6V40L78 18zM0 100V70L22 92zM100 100H70L94 76z" fill={t.light} {...EDGE} strokeWidth={2} />
  ),
};

/** مربعات خفيفة ورا اللغز: علامة النوع من بعيد. */
const CHECKS = (() => {
  let d = '';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if ((r + c) % 2 === 0) d += `M${c * 20} ${r * 20}h20v20h-20z`;
  return d;
})();

function PuzzleScene({ view, extra, number, flip, tone: t }: { view: PuzzleView; extra: PuzzleExtra; number: number; flip: boolean; tone: Tone }) {
  return (
    <>
      <Rect width={100} height={100} fill={t.sky} />
      <Path d={CHECKS} fill={t.far} />
      {PUZZLE_EXTRAS[extra](t, number)}
      <G transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        {extra === 'shadow' && (
          <G opacity={0.35} transform="translate(9 9)">
            {PUZZLE_VIEWS[view]({ ...t, light: t.deep, ground: t.deep, pop: t.deep })}
          </G>
        )}
        {PUZZLE_VIEWS[view](t)}
      </G>
    </>
  );
}

// ----- إيقاع -----

const CLOUD = 'a8 8 0 0 1 2-15a12 12 0 0 1 22-3a9.5 9.5 0 0 1 14 5a7.6 7.6 0 0 1 1 13z';

const BEAT_VIEWS: Record<BeatView, (t: Tone) => ReactNode> = {
  rain: (t) => (
    <>
      <Path d={`M31 34${CLOUD}`} fill={t.far} {...EDGE} />
      <Path d="M30 40l-3 8M42 40l-3 8M54 40l-3 8M66 40l-3 8M17 22l-3 8M88 26l-3 8M15 44l-3 8M84 46l-3 8" {...PEN} stroke={t.pop} strokeWidth={3} />
    </>
  ),
  wave: (t) => (
    <>
      <Path d="M-5 62V46Q18 12 48 16Q66 19 66 32Q58 25 50 31Q46 44 62 50T105 46V62z" fill={t.far} {...EDGE} />
      <Path d="M4 52Q18 28 38 25M20 56Q26 42 38 36" {...PEN} stroke={t.light} strokeWidth={2.6} />
    </>
  ),
  moon: (t) => (
    <>
      <Path d="M58 6a22 22 0 1 0 18 36a19 19 0 0 1-18-36z" fill={t.pop} {...EDGE} />
      <Path d={`${starPath(22, 22, 5)}${starPath(84, 16, 4)}${starPath(18, 48, 3.4)}`} fill={t.light} />
    </>
  ),
  train: (t) => (
    <>
      <Path d="M-5 54H105" stroke={t.deep} strokeWidth={3} />
      <Path d="M8 24H34V48H8zM39 24H65V48H39z" fill={t.light} {...EDGE} />
      <Path d="M70 48V22H84Q96 30 96 48z" fill={t.far} {...EDGE} />
      <Path d="M12.5 29h7v7h-7zM22.5 29h7v7h-7zM43.5 29h7v7h-7zM53.5 29h7v7h-7zM74 27h8v8h-8z" fill={INK} />
      <Path d="M15 51h.1M27 51h.1M46 51h.1M58 51h.1M77 51h.1M89 51h.1" stroke={INK} strokeWidth={7} strokeLinecap="round" />
    </>
  ),
  clouds: (t) => (
    <>
      <Path d={`M18 32${CLOUD}`} fill={t.pop} {...EDGE} />
      <Path d={`M52 50${CLOUD}`} fill={t.light} {...EDGE} />
    </>
  ),
  birds: (t) => (
    <>
      <Path d="M-4 40Q50 52 104 38" {...PEN} stroke={t.deep} strokeWidth={2.6} />
      {([[24, 41], [50, 44], [76, 41]] as const).map(([x, y], i) => (
        <G key={x} transform={`translate(${x} ${y})`}>
          <Path d="M-10-2Q-10-15 2-15A7 7 0 0 1 9-8Q9 0 0 0z" fill={[t.pop, t.far, t.light][i]} {...EDGE} strokeWidth={2.2} />
          <Path d="M9-10l6 2-6 2z" fill={INK} />
          <Circle cx={4} cy={-10} r={1.4} fill={INK} />
        </G>
      ))}
    </>
  ),
  alley: (t) => (
    <>
      <Path d="M-4 62V30H18V62zM18 62V18H42V62zM42 62V34H62V62zM62 62V22H84V62zM84 62V36H105V62z" fill={t.far} {...EDGE} />
      <Path d="M5 38h6v7H5zM24 26h5v7h-5zM33 26h5v7h-5zM24 39h5v7h-5zM49 41h6v7h-6zM68 30h4v7h-4zM76 30h4v7h-4zM68 42h4v6h-4zM90 44h6v7h-6z" fill={t.pop} />
    </>
  ),
  planets: (t) => (
    <>
      <Circle cx={36} cy={30} r={15} fill={t.pop} {...EDGE} />
      <Path d="M23 36Q8 44 13 47Q24 50 46 37T60 19Q58 14 48 21" {...PEN} stroke={INK} strokeWidth={3.4} />
      <Circle cx={78} cy={42} r={8.5} fill={t.far} {...EDGE} />
      <Path d={`${starPath(72, 14, 4.4)}${starPath(90, 22, 3)}${starPath(12, 14, 3.4)}`} fill={t.light} stroke={INK} strokeWidth={1} />
    </>
  ),
};

/** الغلاف يقص من فوق ومن تحت (يبان y من 17 إلى 83 تقريباً)، فالخلفيات العالية تنزل وتصغر شوي عشان تنشاف كاملة. */
const BEAT_FIT: Partial<Record<BeatView, string>> = {
  rain: 'translate(4 13) scale(0.92)',
  wave: 'translate(0 9)',
  moon: 'translate(3 14) scale(0.92)',
  clouds: 'translate(3 14) scale(0.92)',
  alley: 'translate(0 5)',
  planets: 'translate(5 12) scale(0.88)',
};

/** نوتة وحدة: راسها عند (x,y). */
const NOTE = (x: number, y: number) => `M${x} ${y}V${y - 17}l8 3.5v5`;

const BEAT_EXTRAS: Record<BeatExtra, (t: Tone) => ReactNode> = {
  note: (t) => (
    <>
      <Path d="M88 74V50l9 4v6" {...PEN} stroke={INK} strokeWidth={4.6} />
      <Ellipse cx={83} cy={75} rx={6.5} ry={5} fill={t.pop} {...EDGE} />
    </>
  ),
  melody: () => (
    <>
      {([[14, 74], [80, 70], [90, 84]] as const).map(([x, y]) => (
        <G key={x}>
          <Path d={NOTE(x + 3, y)} {...PEN} stroke={INK} strokeWidth={3} />
          <Ellipse cx={x} cy={y} rx={4.4} ry={3.4} fill={INK} />
        </G>
      ))}
    </>
  ),
  bars: (t) => (
    <Path d="M4 92V76h6V92zM12 92V64h6V92zM82 92V68h6V92zM90 92V58h6V92z" fill={t.pop} {...EDGE} strokeWidth={2.2} />
  ),
  echo: (t) => (
    <>
      {['M20 62Q12 74 20 86M10 56Q-1 74 10 92', 'M80 62Q88 74 80 86M90 56Q101 74 90 92'].map((d) => (
        <G key={d}>
          <Path d={d} {...PEN} stroke={INK} strokeWidth={7} />
          <Path d={d} {...PEN} stroke={t.pop} strokeWidth={3} />
        </G>
      ))}
    </>
  ),
  drums: (t) => (
    <>
      {[14, 86].map((x) => (
        <G key={x}>
          <Path d={`M${x - 10} 74V88Q${x} 94 ${x + 10} 88V74z`} fill={t.ground} {...EDGE} />
          <Ellipse cx={x} cy={74} rx={10} ry={4} fill={t.pop} {...EDGE} />
        </G>
      ))}
    </>
  ),
  strings: (t) => (
    <>
      <Path d="M6 100V-2M13 100V-2M87 100V-2M94 100V-2" stroke={INK} strokeWidth={4} />
      <Path d="M6 100V-2M13 100V-2M87 100V-2M94 100V-2" stroke={t.pop} strokeWidth={1.8} />
    </>
  ),
  taps: (t) => (
    <G fill={t.pop} stroke={INK} strokeWidth={2.2}>
      <Circle cx={12} cy={86} r={5} />
      <Circle cx={16} cy={72} r={4} />
      <Circle cx={10} cy={60} r={3} />
      <Circle cx={88} cy={86} r={5} />
      <Circle cx={84} cy={72} r={4} />
      <Circle cx={90} cy={60} r={3} />
    </G>
  ),
  hum: (t) => (
    <>
      <Path d="M2 72q5-8 10 0t10 0M78 72q5-8 10 0t10 0M4 86q5-8 10 0t10 0M76 86q5-8 10 0t10 0" {...PEN} stroke={INK} strokeWidth={6.6} />
      <Path d="M2 72q5-8 10 0t10 0M78 72q5-8 10 0t10 0M4 86q5-8 10 0t10 0M76 86q5-8 10 0t10 0" {...PEN} stroke={t.pop} strokeWidth={2.8} />
    </>
  ),
};

function BeatScene({ view, extra, flip, tone: t }: { view: BeatView; extra: BeatExtra; flip: boolean; tone: Tone }) {
  return (
    <>
      <Rect width={100} height={100} fill={t.sky} />
      <G transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        <G transform={BEAT_FIT[view]}>{BEAT_VIEWS[view](t)}</G>
      </G>
      <Rect y={80} width={100} height={22} fill={t.deep} />
      {BEAT_EXTRAS[extra](t)}
      {/* الطبلة: الشكل الثابت للنوع، وفوقها العصيان */}
      <Path d="M27 64V84Q50 97 73 84V64z" fill={t.ground} {...EDGE} strokeWidth={3} />
      <Path d="M28 70L36 86L43 74L50 90L57 74L64 86L72 70" {...PEN} stroke={t.light} strokeWidth={2.6} />
      <Ellipse cx={50} cy={64} rx={23} ry={8.5} fill={WHITE} {...EDGE} strokeWidth={3} />
      <Tube d="M30 44L45 61" color={t.light} w={2.6} />
      <Tube d="M70 44L55 61" color={t.light} w={2.6} />
    </>
  );
}

// ----- أدوار -----

/** الجبال والأحجار بوجهين، فاتح وظل: عصر الأبعاد. */
const ROLE_VIEWS: Record<RoleView, (t: Tone) => ReactNode> = {
  fog: (t) => (
    <>
      <Path d="M-5 74L20 26L44 74zM52 74L78 22L106 74z" fill={t.far} {...EDGE} />
      <Path d="M20 26L44 74H26zM78 22L106 74H84z" fill={t.ground} />
      <Path d="M-6 44H34M66 40H106M-6 58H26M74 56H106" {...PEN} stroke={INK} strokeWidth={10.5} />
      <Path d="M-6 44H34M66 40H106M-6 58H26M74 56H106" {...PEN} stroke={t.light} strokeWidth={6} />
    </>
  ),
  hills: (t) => (
    <>
      <Path d="M-6 76V46Q14 22 36 42Q42 48 48 76z" fill={t.far} {...EDGE} />
      <Path d="M52 76Q60 30 80 28T106 46V76z" fill={t.far} {...EDGE} />
      <Path d="M-6 76V62Q8 48 26 60T44 76zM60 76Q70 52 86 54T106 64V76z" fill={t.ground} />
    </>
  ),
  palms: (t) => (
    <>
      <Palm x={17} y={74} h={42} tone={t} />
      <Palm x={86} y={74} h={48} tone={t} />
    </>
  ),
  sunset: (t) => (
    <>
      <Circle cx={50} cy={48} r={29} fill={t.pop} {...EDGE} />
      <Path d="M3 44H14M86 44H97M9 23L17 28M91 23L83 28" {...PEN} stroke={INK} strokeWidth={3.4} />
      <Path d="M-5 62H16M84 62H105" {...PEN} stroke={t.far} strokeWidth={5} />
    </>
  ),
  springs: (t) => (
    <>
      <Path d="M-6 76V22H12L20 30H33V76zM106 76V28H88L80 24H67V76z" fill={t.far} {...EDGE} />
      <Path d="M7 26V74M17 31V74M75 27V74M91 31V74" {...PEN} stroke={t.light} strokeWidth={5} />
      <Path d="M-4 73q6-6 12 0t12 0t12 0M68 73q6-6 12 0t12 0t12 0" {...PEN} stroke={INK} strokeWidth={2.6} />
    </>
  ),
  haze: (t) => (
    <>
      <Path d={`M-3 44${CLOUD}`} fill={t.pop} {...EDGE} />
      <Path d={`M62 38${CLOUD}`} fill={t.light} {...EDGE} />
      <Path d={`M66 66${CLOUD}`} fill={t.far} {...EDGE} />
      <Path d={`M-12 70${CLOUD}`} fill={t.far} {...EDGE} />
    </>
  ),
  valleys: (t) => (
    <>
      <Path d="M-6 76V14H16L24 32L22 44L38 76zM106 76V18H86L78 36L80 48L62 76z" fill={t.far} {...EDGE} />
      <Path d="M8 14H16L24 32L22 44L38 76H20L12 46zM94 18H86L78 36L80 48L62 76H82L90 48z" fill={t.ground} />
    </>
  ),
  gems: (t) => (
    <>
      <Path d="M12 74L4 44L17 20L31 42L26 74zM72 74L70 46L84 22L97 44L90 74z" fill={t.pop} {...EDGE} />
      <Path d="M17 20L31 42L26 74H18zM84 22L97 44L90 74H82z" fill={t.far} />
      <Path d="M4 44L17 48L31 42M17 48V74M70 46L83 50L97 44M83 50L82 74" {...PEN} stroke={INK} strokeWidth={2} />
      <Path d="M12 74L4 44L17 20L31 42L26 74zM72 74L70 46L84 22L97 44L90 74z" fill="none" {...EDGE} />
    </>
  ),
};

/** شخص ثاني واقف جنب البطل: أصغر منه، ومن ورا مثله. */
const Mate = ({ x, y, s, t }: { x: number; y: number; s: number; t: Tone }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M-13 34Q-13 8-8 2H8Q13 8 13 34z" fill={t.far} {...EDGE} />
    <Path d="M0-17C-7-17-9-11-9-6L-10 5Q0 9 10 5L9-6C9-11 7-17 0-17z" fill={t.light} {...EDGE} />
    <Path d="M-8.5-8Q0-3 8.5-8" {...PEN} stroke={INK} strokeWidth={4} />
  </G>
);

/** غرض البطل، على يمينه وكبير: ينشاف وهو على الرف بعرض 60 نقطة. */
const ROLE_EXTRAS: Record<RoleExtra, (t: Tone) => ReactNode> = {
  // سيف معقوف
  knight: (t) => (
    <>
      <Path d="M77 72Q93 58 88 32Q71 46 69 68z" fill={t.pop} {...EDGE} />
      <Path d="M64 66L82 76" {...PEN} stroke={INK} strokeWidth={6} />
      <Path d="M72 72L67 82" {...PEN} stroke={INK} strokeWidth={7} />
    </>
  ),
  tale: (t) => (
    <>
      <Path d="M62 58Q72 51 81 58Q90 51 100 58V80Q90 73 81 80Q72 73 62 80z" fill={t.pop} {...EDGE} />
      <Path d="M81 58V80M67 63.5Q72 61 76 63.5M67 70Q72 67.5 76 70M86 63.5Q91 61 95 63.5M86 70Q91 67.5 95 70" {...PEN} stroke={INK} strokeWidth={2.2} />
    </>
  ),
  heir: (t) => <Mate x={82} y={66} s={0.92} t={t} />,
  crown: (t) => (
    <>
      <Path d="M65 80L61 54L72 64L81 47L90 64L101 54L97 80z" fill={t.pop} {...EDGE} />
      <Path d="M65 73H97" {...PEN} stroke={INK} strokeWidth={2.4} />
      <Circle cx={81} cy={46} r={3.6} fill={t.light} {...EDGE} strokeWidth={2} />
    </>
  ),
  path: (t) => (
    <>
      <Path d="M82 86V46" {...PEN} stroke={INK} strokeWidth={6} />
      <Path d="M66 42H90L99 50L90 58H66zM98 61H76L68 68L76 75H98z" fill={t.pop} {...EDGE} />
    </>
  ),
  scroll: (t) => (
    <>
      <Path d="M68 50H94V80H68z" fill={t.pop} {...EDGE} />
      <Path d="M65 50H97M65 80H97" {...PEN} stroke={INK} strokeWidth={8} />
      <Path d="M65 50H97M65 80H97" {...PEN} stroke={t.light} strokeWidth={3} />
      <Path d="M74 59H88M74 65H85" {...PEN} stroke={INK} strokeWidth={2.4} />
      <Circle cx={88} cy={71} r={4} fill={INK} />
    </>
  ),
  // عصا وفانوس
  sage: (t) => (
    <>
      <Path d="M74 92V34Q76 28 85 32V40" {...PEN} stroke={INK} strokeWidth={5} />
      <Path d="M79 46L85 39L91 46zM78 46H92L90 64H80zM78 64H92" fill={t.pop} {...EDGE} />
      <Path d="M85 60Q80 55 85 49Q90 55 85 60z" fill={INK} />
    </>
  ),
  friends: (t) => (
    <>
      <Mate x={17} y={66} s={0.95} t={t} />
      <Mate x={83} y={66} s={0.95} t={t} />
    </>
  ),
};

/** البطل ثابت: من ورا، بغترة وعقال وبشت، والدرب يبدأ من عنده. المكان وغرضه من الاسم. */
function RoleScene({ view, extra, flip, tone: t }: { view: RoleView; extra: RoleExtra; flip: boolean; tone: Tone }) {
  return (
    <>
      <Rect width={100} height={100} fill={t.sky} />
      <G transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>{ROLE_VIEWS[view](t)}</G>
      <Path d="M-5 102V75Q50 66 105 75V102z" fill={t.ground} {...EDGE} />
      {ROLE_EXTRAS[extra](t)}
      {/* البطل يسار النص، عشان غرضه يبان كامل */}
      <G transform={extra === 'friends' ? undefined : 'translate(-9 0)'}>
        <Path d="M37 57Q27 74 25 104H75Q73 74 63 57z" fill={t.deep} {...EDGE} strokeWidth={3} />
        <Path d="M50 66V104M33 73Q30.5 86 30 104M67 73Q69.5 86 70 104" {...PEN} stroke={t.pop} strokeWidth={2.2} />
        <Path d="M50 26C41 26 38 33.5 38 41L35 62Q50 70 65 62L62 41C62 33.5 59 26 50 26z" fill={WHITE} {...EDGE} strokeWidth={3} />
        <Path d="M44 48L42.5 59M56 48L57.5 59" {...PEN} stroke={t.far} strokeWidth={2.2} />
        <Path d="M39 36Q50 42.5 61 36" {...PEN} stroke={INK} strokeWidth={5.8} />
      </G>
    </>
  );
}

function Scene({ spec }: { spec: CoverSpec }) {
  const tone = COVER_TONES[spec.genre][spec.tone];
  if (spec.genre === 'racing') return <RaceScene {...spec} tone={tone} />;
  if (spec.genre === 'adventure') return <QuestScene {...spec} tone={tone} />;
  if (spec.genre === 'rhythm') return <BeatScene {...spec} tone={tone} />;
  if (spec.genre === 'rpg') return <RoleScene {...spec} tone={tone} />;
  return <PuzzleScene {...spec} tone={tone} />;
}

interface Props {
  genre: Genre;
  /** بدون اسم = غلاف النوع العام (وضع الاختيار). */
  name?: string;
  year?: number;
  width: number;
  height: number;
}

export const CoverScene = memo(function CoverScene({ genre, name, year, width, height }: Props) {
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
      <Scene spec={coverSpec(genre, name, year)} />
    </Svg>
  );
});
