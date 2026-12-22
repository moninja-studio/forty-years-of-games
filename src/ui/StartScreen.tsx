import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { yearOf, type Run } from '../engine/run';
import { BIG_BUTTON_H, BigButton, PlainButton } from './BigButton';
import { ShopTop } from './icons';
import { signed } from './numbers';
import { Figure, figureHeight } from './People';
import { Shelf, shelfLayout } from './Shelf';
import { Backdrop } from './ShopParts';
import { stageLayout } from './stage';
import { AWNING_H, COLORS, FONTS, SHOP } from './theme';

interface Props {
  run: Run;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  onContinue(): void;
  onNewRun(): void;
}

const LINE_H = 26;

/**
 * رجعت وفيه جولة محفوظة: رفّك وفريقك مثل ما تركتهم، و«كمّل» أو «جولة جديدة».
 * الجولة الجديدة تمسح القديمة، فنسأل مرة وحدة، والزر الأخضر فيها «رجوع».
 */
export function StartScreen({ run, screenH, onContinue, onNewRun }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const [asking, setAsking] = useState(false);
  const tight = screenH < 600;
  const figure = tight ? 38 : 52;
  const bottom = tight ? 12 : 24;
  const gap = tight ? 10 : 18;
  const crewH = figureHeight(figure);
  // السنة اللي بيكمّل منها: من الدكّان، اللعبة الجاية
  const year = yearOf(run.phase === 'shop' ? run.index + 1 : run.index);
  const actions = 2 * BIG_BUTTON_H + LINE_H + 2 * gap;
  const top = AWNING_H + 56; // تحت زر الكتم
  const shelf = shelfLayout(W - 2 * pad, screenH - top - crewH - actions - bottom - 2 * gap, run.index);
  const floor = bottom + actions + gap + Math.round(crewH * 0.3);
  return (
    <View style={styles.root} testID="start">
      <Backdrop hq={run.hq} year={year} floor={floor} dado={Math.round(crewH * 0.7) + 30} />
      <ShopTop hq={run.hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: top, paddingBottom: bottom }]}>
        <Shelf games={run.shelf} width={W - 2 * pad} layout={shelf} hq={run.hq} />
        <View style={styles.crew}>
          {run.team.map((m) => (
            <Figure key={m.id} name={m.name} skill={m.skill} size={figure} mood="happy" />
          ))}
        </View>
        <View style={[styles.actions, { gap }]}>
          {asking ? (
            <>
              <Text style={styles.line} testID="ask-new">
                تضيع جولتك الحالية؟
              </Text>
              <BigButton key="back" testID="keep-run" label="رجوع" onPress={() => setAsking(false)} />
              <PlainButton key="sure" testID="confirm-new" label="ابدأ جديدة" onPress={onNewRun} />
            </>
          ) : (
            <>
              <BigButton key="continue" testID="continue" label="كمّل" onPress={onContinue} />
              <Text style={styles.line} testID="saved-run">
                {year}، رصيدك {signed(run.cash)}
              </Text>
              <PlainButton key="new" testID="new-run" label="جولة جديدة" onPress={() => setAsking(true)} />
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, justifyContent: 'space-between' },
  crew: { flexDirection: 'row', justifyContent: 'space-evenly' },
  actions: { alignItems: 'center' },
  // على بلاط الأرضية: خلفية فاتحة عشان ينقرا
  line: {
    height: LINE_H,
    paddingHorizontal: 10,
    borderRadius: 7,
    overflow: 'hidden',
    fontFamily: FONTS.text,
    fontSize: 16,
    lineHeight: LINE_H,
    color: COLORS.ink,
    backgroundColor: SHOP.tile,
  },
});
