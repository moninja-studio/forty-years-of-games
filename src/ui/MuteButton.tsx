import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { sound } from './sound';
import { stageLayout } from './stage';
import { COLORS, LINE, MIN_TOUCH, hardShadow } from './theme';

/** البطاقة معلّقة على المظلة وتنزل عنها 3 نقاط بس: على 320 راس الدكّان يبدأ بعد المظلة بأربع. */
const TAG_W = 42;
const TAG_H = 27;
const ICON = 21;

/**
 * زر الكتم: بطاقة صغيرة معلّقة على المظلة في الزاوية اليسار. هدف اللمس 48×48، وينزل فوق راس الشاشة وما تحته شي ينلمس.
 * الحالة بالشكل: سمّاعة وموجتين = شغّال، وسمّاعة وعليها × والبطاقة حبر = مكتوم.
 */
export function MuteButton() {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const muted = useSyncExternalStore(sound.subscribe, sound.muted, sound.muted);
  if (!sound.supported) return null;
  const color = muted ? COLORS.card : COLORS.ink;
  return (
    // flex-end = يسار (الشاشة من اليمين لليسار)، على الويب والجوال
    <View style={[styles.layer, { width: W, paddingHorizontal: pad }]}>
      <Pressable
        testID="mute"
        accessibilityRole="button"
        accessibilityLabel={muted ? 'الصوت مكتوم. اضغط يشتغل' : 'الصوت شغّال. اضغط ينكتم'}
        onPress={() => sound.setMuted(!muted)}
        style={styles.target}
      >
        {({ pressed }) => (
          <View style={[styles.tag, muted && styles.tagMuted, pressed && styles.pressed]}>
            <Svg width={ICON} height={ICON} viewBox="0 0 24 24" pointerEvents="none">
              <Path d="M2.5 9v6h4.2l6.3 5V4L6.7 9z" fill={color} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
              <Path d={muted ? 'M16.4 8.8l6 6.4M22.4 8.8l-6 6.4' : 'M16.6 8.6q2.6 3.4 0 6.8M19.8 5.6q5 6.4 0 12.8'} stroke={color} strokeWidth={2.6} strokeLinecap="round" fill="none" />
            </Svg>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, alignSelf: 'center', alignItems: 'flex-end', pointerEvents: 'box-none' },
  target: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'flex-end' },
  tag: {
    width: TAG_W,
    height: TAG_H,
    marginTop: -LINE, // تطلع من تحت حافة الشاشة: معلّقة
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: LINE,
    borderColor: COLORS.ink,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: COLORS.card,
    boxShadow: hardShadow(2),
  },
  tagMuted: { backgroundColor: COLORS.ink },
  pressed: { transform: [{ translateY: 2 }], boxShadow: hardShadow(0) },
});
