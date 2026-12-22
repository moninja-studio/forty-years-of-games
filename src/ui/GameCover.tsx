import { memo, type ReactNode, type Ref } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';
import { SKILLS, type Skill, type Task } from '../engine/project';
import type { Cover, Genre, ShelfGame } from '../engine/run';
import { Slot } from './GameBox';
import { GenreIcon } from './icons';
import { averageText } from './numbers';
import { TaskSquare } from './TaskTile';
import { COLORS, FONTS, GENRE_NAME, HARD_SHADOW, LINE, SKILL_NAME, hardShadow } from './theme';

/** جسم الشريط: حبر بمحززات فوق وملصق أبيض. شكل كل الأغلفة (الاختيار، والتقييم، والرف). */
function Cartridge({ width, height, children }: { width: number; height?: number; children: ReactNode }) {
  const side = Math.round(width * 0.07);
  const top = Math.round(width * 0.13);
  const ridge = Math.max(2, width * 0.035);
  return (
    <View style={[styles.body, { width, height, borderRadius: Math.max(6, width * 0.08), padding: side, paddingTop: 0 }]}>
      <View style={[styles.ridges, { height: top, gap: ridge * 1.4 }]}>
        {[0, 1, 2, 3, 4].map((k) => (
          <View key={k} style={{ width: ridge, height: top * 0.45, borderRadius: ridge, backgroundColor: COLORS.inkSoft }} />
        ))}
      </View>
      <View style={[styles.sticker, { borderRadius: Math.max(3, width * 0.05) }]}>{children}</View>
    </View>
  );
}

interface CoverProps {
  genre: Genre;
  size: number;
  /** الاسم على الملصق (كلمتين، كل وحدة في سطر). */
  name?: string;
  /** في التقييم: شغل اللعبة، خانة لكل مهمة (كاملة، أو نص، أو فاضية). */
  work?: { done: readonly Task[]; total: number };
}

/** غلاف اللعبة: شريط عليه أيقونة نوعها، واسمها. */
export const GameCover = memo(function GameCover({ genre, size, name, work }: CoverProps) {
  const icon = size * (name ? 0.34 : work ? 0.46 : 0.6);
  const slotGap = 2;
  const slotW = work ? (size * 0.78 - slotGap * (work.total - 1)) / work.total : 0;
  return (
    <Cartridge width={size} height={size}>
      <GenreIcon genre={genre} size={icon} />
      {name !== undefined &&
        name.split(' ').map((word) => (
          <Text key={word} numberOfLines={1} style={[styles.coverName, { fontSize: size * 0.165, lineHeight: size * 0.2 }]}>
            {word}
          </Text>
        ))}
      {work && (
        <View style={[styles.work, { gap: slotGap }]}>
          {Array.from({ length: work.total }, (_, i) => (
            <Slot key={i} index={i} task={work.done[i]} w={slotW} h={size * 0.17} stagger />
          ))}
        </View>
      )}
    </Cartridge>
  );
});

// ----- أغلفة الاختيار -----

const PIP_COLS = 5;
const PIP_GAP = 3;

/** حجم مربع المهمة الصغير على غلاف بهذا العرض. */
export function pipSize(cardWidth: number): number {
  return Math.floor((cardWidth * 0.86 - 10 - PIP_GAP * (PIP_COLS - 1)) / PIP_COLS);
}

/** ترتيب المربعات على الغلاف: كل لون مع بعضه. يرجّع أرقام المهام. */
export function pipOrder(tasks: readonly Skill[]): number[] {
  return tasks.map((_, id) => id).sort((a, b) => SKILLS.indexOf(tasks[a]) - SKILLS.indexOf(tasks[b]) || a - b);
}

/** مكان المربع رقم k داخل صندوق المربعات (من اليسار)، والأول على اليمين. */
export function pipOffset(k: number, pip: number, boxW: number): { x: number; y: number } {
  const col = k % PIP_COLS;
  return { x: boxW - (col + 1) * pip - col * PIP_GAP, y: Math.floor(k / PIP_COLS) * (pip + PIP_GAP) };
}

/** غلاف نوع معروض: أيقونته واسمه، ومربع لكل مهمة بلونها. المقفل باهت وعليه لافتة. */
export function GenreCard({ cover, width, pipsRef }: { cover: Cover; width: number; pipsRef?: Ref<HostInstance> }) {
  const pip = pipSize(width);
  const small = width < 100;
  return (
    <View>
      <View style={{ opacity: cover.locked ? 0.35 : 1 }}>
        <Cartridge width={width}>
          <GenreIcon genre={cover.genre} size={width * 0.44} />
          <Text style={[styles.genre, small && styles.genreSmall]}>{GENRE_NAME[cover.genre]}</Text>
          <View ref={pipsRef} style={[styles.pips, { width: pip * PIP_COLS + PIP_GAP * (PIP_COLS - 1), gap: PIP_GAP }]}>
            {pipOrder(cover.tasks).map((id) => (
              <TaskSquare key={id} skill={cover.tasks[id]} size={pip} />
            ))}
          </View>
        </Cartridge>
      </View>
      {cover.locked && (
        <View style={styles.lockWrap}>
          <View style={styles.lock}>
            <Text style={[styles.lockText, small && styles.lockSmall]}>توّك سويتها</Text>
          </View>
        </View>
      )}
    </View>
  );
}

/** «سباق: 7 برمجة، 3 رسم» لقارئ الشاشة. */
export function coverLabel(cover: Cover): string {
  const parts = SKILLS.map((s) => [s, cover.tasks.filter((t) => t === s).length] as const).filter(([, n]) => n > 0);
  return `${GENRE_NAME[cover.genre]}: ${parts.map(([s, n]) => `${n} ${SKILL_NAME[s].task}`).join('، ')}${cover.locked ? '. مقفل، توّك سويتها' : ''}`;
}

export function gameLabel(g: ShelfGame): string {
  return `${g.name}، ${GENRE_NAME[g.genre]}، ${g.year}، ${averageText(g.average)} من 10${g.hit ? '، ضربة' : ''}`;
}

const styles = StyleSheet.create({
  body: { backgroundColor: COLORS.ink, boxShadow: hardShadow(HARD_SHADOW, 'rgba(20, 48, 42, 0.25)') },
  ridges: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  sticker: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.card, overflow: 'hidden' },
  coverName: { fontFamily: FONTS.text, color: COLORS.ink },
  work: { flexDirection: 'row', marginTop: 4 },
  genre: { fontFamily: FONTS.display, fontSize: 22, lineHeight: 30, color: COLORS.ink },
  genreSmall: { fontSize: 19, lineHeight: 26 },
  pips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 2, marginBottom: 7 },
  lockWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  lock: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    transform: [{ rotate: '-7deg' }],
  },
  lockText: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.ink },
  lockSmall: { fontSize: 13, lineHeight: 19 },
});
