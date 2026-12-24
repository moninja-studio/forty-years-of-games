import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { STUDIO, type Era } from '../data/balance';
import { SKILLS, type Task } from '../engine/project';
import { eraOfYear, type Cover, type Genre, type GameSize, type ShelfGame } from '../engine/run';
import { CoverScene } from './CoverScene';
import { DISC_SPINE, DiscCase, FloppyBody, Slot } from './GameBox';
import { GenreIcon } from './icons';
import { averageText } from './numbers';
import { COLORS, FONTS, GENRE_NAME, SHOP, SKILL_NAME, hardShadow } from './theme';

/** الغلاف واقف: طوله على عرضه. نفس النسبة في كل الشاشات، عشان يطير للرف بدون ما يتمغّط. */
export const COVER_ASPECT = 1.28;
export const coverHeight = (width: number) => Math.round(width * COVER_ASPECT);

/** تحت هذا العرض الاسم ينكتب بسطرين. */
const ONE_LINE_FROM = 100;

interface CoverProps {
  genre: Genre;
  /** العرض. الطول من coverHeight. */
  size: number;
  /** اسم اللعبة: ينكتب على الملصق، وينرسم فوقه. بدونه = غلاف النوع (الاختيار). */
  name?: string;
  /** سنة اللعبة: شكل الغلاف حسب عصرها (gameForm). */
  year: number;
  /** في التقييم: شغل اللعبة، خانة لكل مهمة (كاملة، أو نص، أو فاضية). */
  work?: { done: readonly Task[]; total: number };
}

/** شكل اللعبة في عصرها: كارتردج، ومن 1993 فلوبي، ومن 2001 علبة قرص. */
export type GameForm = 'cartridge' | 'floppy' | 'disc';
const FORM: Record<Era['id'], GameForm> = { pixel: 'cartridge', music: 'floppy', depth: 'disc' };
export const gameForm = (year: number): GameForm => FORM[eraOfYear(year).id];

/**
 * غلاف اللعبة واقف بشكل عصره: كارتردج 1985 (جسم حبر بمحززات)، أو فلوبي 1993 (زاوية مقصوصة وغطا معدن)، أو علبة قرص 2001 (كعب على الجنب، والقرص طالع من فوقها).
 * وعليه رسمة، وتحتها الاسم. نفسه في الاختيار والتقييم والرف والنهاية، والمقاس واحد لكل الأشكال.
 */
export const GameCover = memo(function GameCover({ genre, size, name, year, work }: CoverProps) {
  const form = gameForm(year);
  const floppy = form === 'floppy';
  const disc = form === 'disc';
  const side = Math.max(3, Math.round(size * (disc ? 0.045 : 0.055)));
  /** يمين العلبة كعبها. */
  const right = disc ? Math.round(size * (DISC_SPINE + 0.035)) : side;
  /** القرص الطالع فوق العلبة. */
  const peek = disc ? Math.round(size * 0.1) : 0;
  const head = disc ? peek + side : Math.round(size * (floppy ? 0.17 : 0.12));
  const ridge = Math.max(2, size * 0.035);
  const innerW = size - side - right;
  const innerH = coverHeight(size) - head - side;
  const oneLine = size >= ONE_LINE_FROM;
  const line = size * (oneLine ? 0.2 : 0.215);
  const stripH = Math.round(name === undefined ? size * 0.27 : oneLine ? line + size * 0.03 : line * 2 + 4);
  const workH = work ? Math.round(size * 0.13) : 0;
  const slotGap = 2;
  const slotW = work ? (innerW - 8 - slotGap * (work.total - 1)) / work.total : 0;
  return (
    <View
      style={[
        styles.body,
        form !== 'cartridge' && styles.floppy,
        { width: size, height: coverHeight(size), borderRadius: Math.max(6, size * 0.08), paddingLeft: side, paddingRight: right, paddingBottom: side },
      ]}
    >
      {floppy && <FloppyBody w={size} h={coverHeight(size)} plate={head * 0.8} />}
      {disc && <DiscCase w={size} h={coverHeight(size)} peek={peek} />}
      <View style={[styles.ridges, { height: head, gap: ridge * 1.4 }]}>
        {form === 'cartridge' &&
          [0, 1, 2, 3, 4].map((k) => (
            <View key={k} style={{ width: ridge, height: head * 0.5, borderRadius: ridge, backgroundColor: COLORS.inkSoft }} />
          ))}
      </View>
      <View style={[styles.sticker, { borderRadius: Math.max(3, size * 0.045) }]}>
        <CoverScene genre={genre} name={name} year={year} width={innerW} height={innerH - stripH - workH} />
        <View style={[styles.strip, { height: stripH, paddingTop: name && !oneLine ? 2 : 0 }]}>
          {name === undefined ? (
            <GenreIcon genre={genre} size={stripH * 0.86} />
          ) : (
            (oneLine ? [name] : name.split(' ')).map((text) => (
              // السطرين بدون قص: همزة «أسطورة» تطلع فوق السطر شوي
              <Text key={text} numberOfLines={oneLine ? 1 : undefined} style={[styles.name, { fontSize: size * (oneLine ? (disc ? 0.118 : 0.125) : 0.17), lineHeight: line }]}>
                {text}
              </Text>
            ))
          )}
        </View>
        {work && (
          <View style={[styles.work, { height: workH, gap: slotGap }]}>
            {Array.from({ length: work.total }, (_, i) => (
              <Slot key={i} index={i} task={work.done[i]} w={slotW} h={workH - 5} stagger />
            ))}
          </View>
        )}
      </View>
    </View>
  );
});

/** «سباق: 7 برمجة، 3 رسم» لقارئ الشاشة. */
export function coverLabel(cover: Cover, size: GameSize = 'normal'): string {
  const tasks = size === 'big' ? [...cover.tasks, ...cover.extra] : cover.tasks;
  const parts = SKILLS.map((s) => [s, tasks.filter((t) => t === s).length] as const).filter(([, n]) => n > 0);
  return `${GENRE_NAME[cover.genre]}: ${parts.map(([s, n]) => `${n} ${SKILL_NAME[s].task}`).join('، ')}${cover.locked ? '. مقفل، توّك سويتها' : ''}`;
}

export function gameLabel(g: ShelfGame): string {
  return `${g.name}، ${GENRE_NAME[g.genre]}، ${g.year}، ${averageText(g.average)} من ${STUDIO.SCORE_MAX}${g.hit ? '، ضربة' : ''}`;
}

const styles = StyleSheet.create({
  body: { backgroundColor: COLORS.ink, boxShadow: hardShadow(3, SHOP.shade) },
  floppy: { backgroundColor: 'transparent' },
  ridges: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  sticker: { flex: 1, backgroundColor: COLORS.card, overflow: 'hidden' },
  strip: { alignItems: 'center', justifyContent: 'center', borderTopWidth: 2, borderTopColor: COLORS.ink, backgroundColor: COLORS.card },
  name: { fontFamily: FONTS.text, color: COLORS.ink, textAlign: 'center' },
  work: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start' },
});
