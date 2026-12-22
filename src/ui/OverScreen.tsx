import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { hitsOf, yearOf, type Run } from '../engine/run';
import { BigButton } from './BigButton';
import { ShopAwning } from './icons';
import { signed } from './numbers';
import { Shelf } from './Shelf';
import { stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS } from './theme';

function Stat({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text testID={testID} style={styles.statValue}>
        {value}
      </Text>
    </View>
  );
}

/** نهاية الجولة: كمّلت العصر، أو أفلس الاستوديو. رفّك وعدد ضرباتك، وجولة جديدة. */
export function OverScreen({ run, flyFrom, onNewRun }: { run: Run; flyFrom: Rect | null; onNewRun(): void }) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const bankrupt = run.outcome === 'bankrupt';
  return (
    <View style={styles.root} testID={bankrupt ? 'bankrupt' : 'finished'}>
      <ShopAwning />
      <View style={[styles.column, { width: W, paddingHorizontal: pad }]}>
        <View style={styles.titles}>
          <Text style={styles.title}>{bankrupt ? 'أفلس الاستوديو' : 'نهاية عصر البكسل'}</Text>
          <Text style={styles.years}>
            من {yearOf(0)} إلى {yearOf(run.index)}
          </Text>
        </View>
        <Shelf games={run.shelf} width={W - 2 * pad} flyFrom={flyFrom} />
        <View style={styles.stats}>
          <Stat testID="hits" label="ضرباتك" value={`${hitsOf(run)} من ${run.shelf.length}`} />
          <Stat testID="final-cash" label="الرصيد" value={signed(run.cash)} />
        </View>
        <BigButton testID="new-run" label="جولة جديدة" onPress={onNewRun} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, paddingTop: AWNING_H + 12, paddingBottom: 24, alignItems: 'center', justifyContent: 'space-evenly' },
  titles: { alignItems: 'center' },
  title: { fontFamily: FONTS.display, fontSize: 36, lineHeight: 52, color: COLORS.ink, textAlign: 'center' },
  years: { fontFamily: FONTS.text, fontSize: 16, lineHeight: 24, color: COLORS.inkSoft },
  stats: { flexDirection: 'row', gap: 40 },
  stat: { alignItems: 'center' },
  statLabel: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.inkSoft },
  statValue: { fontFamily: FONTS.display, fontSize: 34, lineHeight: 46, color: COLORS.ink },
});
