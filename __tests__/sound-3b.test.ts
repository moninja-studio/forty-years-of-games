/** أصوات 3ب من لحظات feel.ts لين الجهاز: كل لحظة صوتها، والجهاز ينقطع صوته لو طلع اللاعب، والحجم تحت الحد. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const log: string[] = [];
let clock = 0;
let saved: string | null = null;
jest.mock('expo-haptics', () => {
  const buzz = () => Promise.resolve();
  return { impactAsync: buzz, notificationAsync: buzz, selectionAsync: buzz, ImpactFeedbackStyle: {}, NotificationFeedbackType: {} };
});
jest.mock('../src/ui/sound', () => {
  const { createMixer, muteStore } = jest.requireActual('../src/ui/sound/mix');
  const out = {
    supported: true,
    play: (file: string) => (log.push(file), { stop: () => log.push(`stop ${file}`) }),
    music: (track: string | null, delay: number) => log.push(`music ${track} ${delay}`),
    musicLevel() {}, duck: () => log.push('duck'), awake() {},
  };
  return { sound: createMixer(out, () => clock, muteStore(() => ({ getItem: () => saved, setItem() {} }))) };
});

function load(muted = false) {
  log.length = 0;
  clock = 0;
  saved = muted ? '1' : null;
  let feel!: typeof import('../src/ui/feel').feel;
  jest.isolateModules(() => ({ feel } = require('../src/ui/feel')));
  return feel;
}
type Feel = ReturnType<typeof load>;
const MOMENTS: [string, (f: Feel) => void, string[]][] = [
  ['القطعة الأولى', (f) => f.part(1), ['part-1']],
  ['القطعة الثالثة', (f) => f.part(3), ['part-3']],
  ['جهازك جاهز', (f) => f.consoleDone(), ['ready', 'duck']],
  ['رجع للرف', (f) => f.dock(), ['dock']],
  ['شراء المركز', (f) => f.centre(), ['centre']],
  ['راح للمركز', (f) => f.send(), ['send']],
  ['رجع من المركز', (f) => f.comeHome(), ['home']],
  ['المحرك كبر', (f) => f.engineUp(), ['level']],
  ['المحرك خلّص مهمة: نوتة اللحن وترسه', (f) => f.engine(), ['match-3', 'engine']],
];

it.each(MOMENTS)('%s: صوته مرة وحدة، والكتم يسكته', (_, act, files) => {
  act(load());
  expect(log).toEqual(files);
  act(load(true));
  expect(log).toEqual([]);
});

it('اللمبات تطلع وحدة وحدة، والزايدة ما تكسر شي', () => {
  const feel = load();
  for (const n of [1, 2, 3, 4, 5]) {
    clock += 130;
    feel.lampOn(n);
  }
  expect(log).toEqual(['lamp-1', 'lamp-2', 'lamp-3', 'lamp-4', 'lamp-4']);
});

it('اللي طلع من الدكّان وسط «جهازك جاهز!» ينقطع صوته معه', () => {
  const feel = load();
  feel.scene({ screen: 'shop', era: 'pixel', first: false });
  feel.consoleDone();
  feel.scene({ screen: 'choose', era: 'pixel', first: false });
  expect(log).toEqual(['ready', 'duck', 'stop ready']);
});

it('كل الأصوات أقل من مليون بايت، وصوت الانترو هو اللي اختاره المدير', () => {
  const dir = join(__dirname, '../assets/sounds');
  const files = readdirSync(dir).filter((f) => /\.(mp3|wav)$/.test(f));
  expect(files.reduce((n, f) => n + statSync(join(dir, f)).size, 0)).toBeLessThan(1_000_000);
  expect(createHash('md5').update(readFileSync(join(dir, 'intro.mp3'))).digest('hex')).toBe('1b08c60cb4ef355338a7d73204693a22');
});
