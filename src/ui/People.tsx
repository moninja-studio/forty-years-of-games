/**
 * وجوه الموظفين: راس يطلع من ورا المكتب، بشكل ثابت لكل اسم (شعر أو غترة أو طاقية، أو حجاب).
 * لون التخصص يبقى في الدائرة تحت الراس: الوجه للألفة، واللون للّعب.
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Skill } from '../engine/project';
import { hashText } from './coverSpec';
import { SkillIcon } from './icons';
import { COLORS, FOLK, LINE, SKILL_COLOR, SKILL_INK } from './theme';
import { isFemale } from './words';

export type Mood = 'happy' | 'sad';

const INK = COLORS.ink;
const LINEWORK = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** اللي يجي ورا الوجه (غترة، حجاب، شعر طويل). */
function Behind({ female, style, scarf }: { female: boolean; style: number; scarf: string }) {
  if (female) {
    if (style < 3) return <Path d="M24 3C10 3 6 14 7 26C7 36 5 42 3 47H45C43 42 41 36 41 26C42 14 38 3 24 3z" fill={scarf} {...LINEWORK} />;
    if (style === 4)
      return (
        <>
          <Circle cx={24} cy={6} r={5.4} fill={INK} />
          <Path d="M24 6C12 6 8 14 8.5 24C8.5 30 9 34 10 37H18V30H30V37H38C39 34 39.5 30 39.5 24C40 14 36 6 24 6z" fill={INK} {...LINEWORK} />
        </>
      );
    return <Path d="M24 5C11 5 8 14 9 26C9 34 8 38 6 41H17V36H31V41H42C40 38 39 34 39 26C40 14 37 5 24 5z" fill={INK} {...LINEWORK} />;
  }
  if (style < 2) return <Path d="M24 4C11 4 7 13 8 24L4 45H15L18 34H30L33 45H44L40 24C41 13 37 4 24 4z" fill={COLORS.card} {...LINEWORK} />;
  return null;
}

/** اللي يجي فوق الوجه. */
function OnTop({ female, style, scarf }: { female: boolean; style: number; scarf: string }) {
  if (female) {
    if (style < 3) return <Path d="M12 24C12 13 17 10 24 10S36 13 36 24C34 16 30 14 24 14S14 16 12 24z" fill={scarf} {...LINEWORK} />;
    if (style === 4) return <Path d="M11.5 23C11 13 17 9 24 9S37 13 36.5 23Q24 17.5 11.5 23z" fill={INK} {...LINEWORK} />;
    return <Path d="M12 25C11 13 17 8 24 8S37 13 36 25C33 21 31 17 28 14C24 19 17 20 12 25z" fill={INK} {...LINEWORK} />;
  }
  if (style < 2)
    return (
      <>
        <Path d="M11 21C11 10 17 6 24 6S37 10 37 21C33 16 29 15 24 15S15 16 11 21z" fill={COLORS.card} {...LINEWORK} />
        <Path d="M12.5 11.5Q24 6.5 35.5 11.5" fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
      </>
    );
  if (style === 2) return <Path d="M11.5 20C11 10 16 6 24 6S37 10 36.5 20Q24 14.5 11.5 20z" fill={COLORS.card} {...LINEWORK} />;
  if (style === 3) return <Path d="M11 24C8 11 16 5 25 5C36 5 40 13 37 24C36 19 34 16 31 15C25 17 17 16 14 15C12 17 11 20 11 24z" fill={INK} {...LINEWORK} />;
  return (
    <G fill={INK}>
      {([[13, 15], [18, 10], [24, 8], [30, 10], [35, 15], [12, 21], [36, 21]] as const).map(([x, y]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={5} />
      ))}
    </G>
  );
}

/** ريشة الكاتب ورا أذنه. */
const Quill = () => (
  <>
    <Path d="M35.6 30.5L39 23.4Q36.2 11.5 45.2 3.4Q49 13.5 42 24.2L39 23.4" fill={COLORS.card} {...LINEWORK} strokeWidth={2.2} />
    <Path d="M39.6 22Q40.4 14.5 44.4 7.5" fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
  </>
);

/** راس الموظف. نفس الاسم = نفس الوجه دايماً. writer = كاتب: ريشة ورا أذنه (زيادة على الدائرة، مو بدالها). */
export const Head = memo(function Head({ name, size, mood = 'happy', writer = false }: { name: string; size: number; mood?: Mood; writer?: boolean }) {
  const h = hashText(name);
  const female = isFemale(name);
  const style = (h >>> 3) % 5;
  const scarf = FOLK.scarf[(h >>> 7) % FOLK.scarf.length];
  const skin = FOLK.skin[(h >>> 11) % FOLK.skin.length];
  const glasses = (h >>> 14) % 4 === 0;
  const moustache = !female && (h >>> 17) % 2 === 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" pointerEvents="none">
      <Behind female={female} style={style} scarf={scarf} />
      <Ellipse cx={24} cy={26} rx={12.5} ry={14} fill={skin} {...LINEWORK} />
      <OnTop female={female} style={style} scarf={scarf} />
      <Circle cx={19} cy={24.5} r={2} fill={INK} />
      <Circle cx={29} cy={24.5} r={2} fill={INK} />
      {glasses && (
        <G fill="none" stroke={INK} strokeWidth={1.8}>
          <Circle cx={18.5} cy={24.5} r={4.8} />
          <Circle cx={29.5} cy={24.5} r={4.8} />
        </G>
      )}
      {moustache && <Path d="M18.5 31.5Q21.5 28.5 24 30.3Q26.5 28.5 29.5 31.5Q26.5 32.6 24 31.8Q21.5 32.6 18.5 31.5z" fill={INK} />}
      <Path d={mood === 'happy' ? 'M20 33.5q4 3.4 8 0' : 'M20 35.5q4-3.2 8 0'} fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      {writer && <Quill />}
    </Svg>
  );
});

/** الدائرة: لون التخصص وأيقونته. هي «الموظف» في كل قواعد اللعبة. */
export function Avatar({ skill, size = 64, lifted = false }: { skill: Skill; size?: number; lifted?: boolean }) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: SKILL_COLOR[skill] }, lifted && styles.lifted]}>
      <SkillIcon skill={skill} size={size * 0.53} color={SKILL_INK[skill]} />
    </View>
  );
}

/** موظف كامل بدون مكتب: راسه فوق دائرته. للسحب، والرجعة من الدورة، وشاشة النهاية. */
export function Figure({ name, skill, size, mood, lifted }: { name: string; skill: Skill; size: number; mood?: Mood; lifted?: boolean }) {
  const head = Math.round(size * 0.72);
  return (
    <View style={styles.figure}>
      <View style={{ marginBottom: -Math.round(size * 0.18) }}>
        <Head name={name} size={head} mood={mood} writer={skill === 'story'} />
      </View>
      <Avatar skill={skill} size={size} lifted={lifted} />
    </View>
  );
}

/** ارتفاع Figure بنفس الحجم. */
export const figureHeight = (size: number) => Math.round(size * 0.72) - Math.round(size * 0.18) + size;

/** غرض على المكتب ورا الموظف: شاشة للمبرمج، وكاس فرش للرسّام، وسماعة لمصمم الصوت، ودواة وريشة فوق كتاب للكاتب. أشكال عامة بدون أي جهاز حقيقي. */
export const DeskProp = memo(function DeskProp({ skill, size }: { skill: Skill; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" pointerEvents="none">
      {skill === 'code' && (
        <>
          <Rect x={2} y={4} width={28} height={22} rx={3} fill={COLORS.card} {...LINEWORK} />
          <Rect x={6.5} y={8.5} width={19} height={12} rx={2} fill={INK} />
          <Path d="M10 12h7M10 16h11" stroke={COLORS.track} strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M10 30h12" {...LINEWORK} />
        </>
      )}
      {skill === 'sound' && (
        <>
          <Rect x={6} y={2} width={20} height={29} rx={3} fill={COLORS.card} {...LINEWORK} />
          <Circle cx={16} cy={20.5} r={6.4} fill={INK} />
          <Circle cx={16} cy={20.5} r={2.2} fill={COLORS.track} />
          <Circle cx={16} cy={8.5} r={2.8} fill={INK} />
        </>
      )}
      {skill === 'story' && (
        <>
          <Path d="M14.5 17Q13 7 25.5 1.5Q27.5 11 17.5 16.5z" fill={COLORS.card} {...LINEWORK} strokeWidth={2.3} />
          <Path d="M15.6 17Q17.5 10.5 22.5 6" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
          <Path d="M9.5 17.5H20.5L22.5 24H7.5z" fill={INK} {...LINEWORK} />
          <Path d="M2.5 24.5H29.5V30.5H2.5z" fill={COLORS.card} {...LINEWORK} />
          <Path d="M8.5 24.5V30.5" stroke={INK} strokeWidth={2} />
        </>
      )}
      {skill === 'art' && (
        <>
          <Path d="M10 18L6 5M16 18V3M22 18L27 6" {...LINEWORK} strokeWidth={3.4} />
          <Path d="M7 16H25L23 31H9z" fill={COLORS.card} {...LINEWORK} />
          <Path d="M8 21.5H24" stroke={INK} strokeWidth={2} />
        </>
      )}
    </Svg>
  );
});

const styles = StyleSheet.create({
  circle: { borderWidth: LINE, borderColor: COLORS.ink, alignItems: 'center', justifyContent: 'center' },
  lifted: { boxShadow: '0px 12px 0px rgba(20, 48, 42, 0.28)' },
  figure: { alignItems: 'center' },
});
