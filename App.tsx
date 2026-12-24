import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { IntroVideo } from './src/ui/IntroVideo';
import { StudioGame } from './src/ui/StudioGame';
import { COLORS, FONTS, FONT_FILES } from './src/ui/theme';

type FontSet = { load(font: string, text?: string): Promise<unknown> };

export default function App() {
  // الخطوط ملفات داخل التطبيق (ما تنحمّل من رابط خارجي). لو فشل التحميل نكمّل بخط النظام.
  const [loaded, error] = useFonts(FONT_FILES);
  // الانترو أول، واللعبة تنركب لما يبدا يختفي: فما يمشي شي فيها وراه
  const [intro, setIntro] = useState<'on' | 'leaving' | 'done'>('on');
  const onLeave = useCallback(() => setIntro('leaving'), []);
  const onDone = useCallback(() => setIntro('done'), []);
  // على الويب المتصفح ما يجيب خط العناوين إلا أول ما ينكتب فيه، فنحمّله من البداية
  // عشان أول ورقة ناقد ما تطلع بخط النظام لحظة.
  useEffect(() => {
    if (!loaded || Platform.OS !== 'web') return;
    const fonts = (globalThis as { document?: { fonts?: FontSet } }).document?.fonts;
    fonts?.load(`20px "${FONTS.display}"`, 'ضربة! مرة ثانية ؟ 0123456789').catch(() => {});
  }, [loaded]);
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: COLORS.bg }} />;
  return (
    <>
      {intro !== 'on' && <StudioGame />}
      {intro !== 'done' && <IntroVideo onLeave={onLeave} onDone={onDone} />}
      <StatusBar style={intro === 'on' ? 'light' : 'dark'} />
    </>
  );
}
