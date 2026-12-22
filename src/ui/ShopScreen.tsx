import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import { RUN } from '../data/balance';
import { checkTrain, train, yearOf, type Member, type Run, type TrainResult } from '../engine/run';
import { BigButton } from './BigButton';
import { Avatar, AwayDesk, isFemale, personLabel, ShopDesk } from './Desk';
import { feel } from './feel';
import { ShopAwning } from './icons';
import { signed, useCountTo } from './numbers';
import { Shelf } from './Shelf';
import { deskWidth, DESK_GAP, stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS, HARD_SHADOW, LINE, MOTION, PALETTE, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { useFingerDrag } from './useFingerDrag';

interface Props {
  run: Run;
  /** مكان الغلاف الجديد في التقييم: منه يطير للرف. */
  flyFrom: Rect | null;
  onNext(): void;
}

/** ليش ما انقبل في الدورة. */
const REFUSAL: Partial<Record<TrainResult, string>> = {
  max: '3 نجوم هي الأعلى',
  poor: 'الرصيد ما يكفي',
  last: 'لازم يبقى أحد في الدكّان',
};
const REFUSAL_MS = 1600;
const DROP_SLOP = 10;

interface Lift {
  member: Member;
  /** مكان دائرته بإحداثيات الشاشة نفسها. */
  x: number;
  y: number;
}

interface DeskDrag {
  onGrab(member: Member, view: HostInstance | null): void;
  onMove(dx: number, dy: number, x: number, y: number): void;
  onDrop(member: Member, x: number, y: number, moved: boolean): void;
}

/** مكتب تسحب منه الموظف. */
function DraggableDesk({ member, width, empty, tag, shake, drag }: {
  member: Member;
  width: number;
  empty: boolean;
  tag?: string;
  shake: Animated.Value;
  drag: DeskDrag;
}) {
  const ref = useRef<HostInstance>(null);
  const panHandlers = useFingerDrag({
    onGrab: () => drag.onGrab(member, ref.current),
    onMove: drag.onMove,
    onDrop: (x, y, moved) => drag.onDrop(member, x, y, moved),
  });
  return (
    <Animated.View style={{ transform: [{ translateX: shake }] }}>
      <View ref={ref} testID={`shop-desk-${member.id}`} accessibilityLabel={personLabel(member)} {...panHandlers}>
        <ShopDesk person={member} width={width} empty={empty} tag={tag} />
      </View>
    </Animated.View>
  );
}

/** الدكّان بين مشروعين: الرف، ولوحة التدريب، والمكاتب بموظفينك، والرصيد والسنة الجاية. */
export function ShopScreen({ run, flyFrom, onNext }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const deskW = deskWidth(W, pad, run.team.length);
  const small = height < 640;
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const cash = useCountTo(run.cash, MOTION.spend);
  const graduates = run.settlement?.graduates ?? [];

  const rootRef = useRef<HostInstance>(null);
  const boardRef = useRef<HostInstance>(null);
  const root = useRef({ x: 0, y: 0 });
  const board = useRef<Rect | null>(null);

  const pan = useRef(new Animated.ValueXY()).current;
  const grabbed = useRef<number | null>(null);
  const [lift, setLift] = useState<Lift | null>(null);
  const [over, setOver] = useState(false);
  const overRef = useRef(false);
  const boardPop = useRef(new Animated.Value(1)).current;
  const shakes = useRef(run.team.map(() => new Animated.Value(0))).current;
  const [refusal, setRefusal] = useState<string | null>(null);

  useEffect(() => {
    if (refusal === null) return;
    const t = setTimeout(() => setRefusal(null), REFUSAL_MS);
    return () => clearTimeout(t);
  }, [refusal]);

  const hoverBoard = useCallback((on: boolean) => {
    if (overRef.current === on) return;
    overRef.current = on;
    setOver(on);
  }, []);

  const onBoard = (x: number, y: number): boolean => {
    const r = board.current;
    return !!r && x >= r.x - DROP_SLOP && x <= r.x + r.w + DROP_SLOP && y >= r.y - DROP_SLOP && y <= r.y + r.h + DROP_SLOP;
  };

  const drag: DeskDrag = {
    onGrab(member, view) {
      pan.stopAnimation();
      pan.setValue({ x: 0, y: 0 });
      grabbed.current = member.id;
      hoverBoard(false);
      setRefusal(null);
      feel.pick();
      rootRef.current?.measureInWindow((x, y) => {
        root.current = { x, y };
      });
      boardRef.current?.measureInWindow((x, y, w, h) => {
        board.current = { x, y, w, h };
      });
      view?.measureInWindow((x, y, w) => {
        if (grabbed.current !== member.id) return; // انفلت قبل القياس
        setLift({ member, x: x - root.current.x + w / 2, y: y - root.current.y });
      });
    },
    onMove(dx, dy, x, y) {
      pan.setValue({ x: dx, y: dy });
      if (grabbed.current !== null) hoverBoard(onBoard(x, y));
    },
    onDrop(member, x, y, moved) {
      if (grabbed.current !== member.id) return;
      grabbed.current = null;
      hoverBoard(false);
      if (moved && onBoard(x, y)) {
        const res = train(run, member.id);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setLift(null);
          feel.match();
          boardPop.setValue(0.94);
          Animated.spring(boardPop, { toValue: 1, speed: 24, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
          refresh();
          return;
        }
        feel.reject();
        setRefusal(REFUSAL[res] ?? null);
        const step = (to: number) => Animated.timing(shakes[member.id], { toValue: to, duration: 50, useNativeDriver: USE_NATIVE_DRIVER });
        Animated.sequence([step(8), step(-8), step(6), step(-6), step(0)]).start();
      }
      // يرجع لمكتبه
      Animated.spring(pan, { toValue: { x: 0, y: 0 }, speed: 24, bounciness: 4, useNativeDriver: false }).start(({ finished }) => {
        if (finished && grabbed.current === null) setLift(null);
      });
    },
  };

  const canTrain = lift !== null && checkTrain(run, lift.member.id) === 'ok';
  const dimBoard = lift !== null && !canTrain && refusal === null;

  return (
    <View ref={rootRef} style={styles.root} testID="shop">
      <ShopAwning />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: AWNING_H + (small ? 6 : 14) }]}>
        <View style={styles.header}>
          <Text testID="shop-year" accessibilityLabel={`السنة الجاية ${yearOf(run.index + 1)}`} style={styles.year}>
            {yearOf(run.index + 1)}
          </Text>
          <View style={styles.cash}>
            <Text style={styles.cashLabel}>الرصيد</Text>
            <Text testID="shop-cash" style={styles.cashValue}>
              {signed(cash)}
            </Text>
          </View>
        </View>

        <View style={styles.shelf}>
          <Shelf games={run.shelf} width={W - 2 * pad} flyFrom={flyFrom} />
        </View>

        <Animated.View
          ref={boardRef}
          testID="training"
          accessibilityLabel={`لوحة التدريب: اسحب موظف هنا. السعر ${RUN.TRAIN_COST}، ويغيب مشروع ويرجع بنجمة زيادة`}
          style={[
            styles.board,
            { height: small ? 72 : 88, opacity: dimBoard ? 0.5 : 1, transform: [{ scale: boardPop }] },
            canTrain && styles.boardReady,
            canTrain && over && styles.boardOver,
          ]}
        >
          <View style={styles.boardText}>
            <Text style={styles.boardTitle}>{refusal ?? 'اسحب موظف للدورة'}</Text>
            <Text style={styles.boardHint}>يغيب مشروع، ويرجع بنجمة زيادة</Text>
          </View>
          <View style={styles.price}>
            <Text style={styles.priceText}>{RUN.TRAIN_COST}</Text>
          </View>
        </Animated.View>

        <View style={styles.desks}>
          {run.team.map((m) =>
            m.training ? (
              <AwayDesk key={m.id} person={m} width={deskW} ring={false} />
            ) : (
              <DraggableDesk
                key={m.id}
                member={m}
                width={deskW}
                empty={lift?.member.id === m.id}
                tag={graduates.includes(m.id) ? (isFemale(m.name) ? 'رجعت بنجمة' : 'رجع بنجمة') : undefined}
                shake={shakes[m.id]}
                drag={drag}
              />
            ),
          )}
        </View>

        <View style={styles.next}>
          <BigButton testID="next-project" label="المشروع الجاي" onPress={onNext} />
        </View>
      </View>

      {/* الموظف تحت إصبعك: إحداثيات يسار/فوق ثابتة */}
      {lift && (
        <View style={[StyleSheet.absoluteFill, styles.overlay]}>
          <Animated.View
            style={{
              position: 'absolute',
              left: lift.x - AVATAR / 2,
              top: lift.y + 8,
              alignItems: 'center',
              transform: [...pan.getTranslateTransform(), { scale: 1.1 }],
            }}
          >
            <Avatar skill={lift.member.skill} lifted />
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const AVATAR = 64;

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, paddingBottom: 16, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  year: { fontFamily: FONTS.display, fontSize: 32, lineHeight: 40, color: COLORS.ink },
  cash: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cashLabel: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.inkSoft },
  cashValue: { fontFamily: FONTS.display, fontSize: 32, lineHeight: 40, color: COLORS.ink },
  shelf: { zIndex: 1 },
  board: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    gap: 10,
    borderRadius: 14,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.ink,
    boxShadow: hardShadow(HARD_SHADOW, 'rgba(20, 48, 42, 0.25)'),
  },
  boardReady: { backgroundColor: COLORS.brand },
  boardOver: { borderColor: COLORS.card },
  boardText: { flex: 1 },
  boardTitle: { fontFamily: FONTS.display, fontSize: 21, lineHeight: 30, color: COLORS.card },
  boardHint: { fontFamily: FONTS.text, fontSize: 12.5, lineHeight: 18, color: PALETTE.plaster },
  price: {
    minWidth: 50,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: COLORS.card,
  },
  priceText: { fontFamily: FONTS.display, fontSize: 22, lineHeight: 32, color: COLORS.ink },
  desks: { flexDirection: 'row', justifyContent: 'space-between', gap: DESK_GAP },
  next: { alignItems: 'center' },
  overlay: { direction: 'ltr', pointerEvents: 'none' },
});
