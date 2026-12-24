/** صوت الانترو من نفس اللحظات اللي تناديها الشاشة (feel.ts) لين الجهاز. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const log: string[] = [];
let saved: string | null = null;
jest.mock('expo-haptics', () => ({ impactAsync: () => Promise.resolve(), ImpactFeedbackStyle: {} }));
jest.mock('../src/ui/sound', () => {
  const { createMixer, muteStore } = jest.requireActual('../src/ui/sound/mix');
  const out = {
    supported: true,
    play: (file: string) => (log.push(file), { stop: () => log.push(`stop ${file}`) }),
    music: (track: string | null) => log.push(`music ${track}`),
    musicLevel() {}, duck() {}, awake() {},
  };
  return { sound: createMixer(out, () => 0, muteStore(() => ({ getItem: () => saved, setItem() {} }))) };
});

function load(muted: boolean) {
  log.length = 0;
  saved = muted ? '1' : null;
  let feel!: typeof import('../src/ui/feel').feel;
  jest.isolateModules(() => ({ feel } = require('../src/ui/feel')));
  return feel;
}

it('أول ملف ينفك، على الويب والجوال: اللمسة ممكن تجي بسرعة', () => {
  for (const list of ['files.ts', 'files.web.ts']) {
    const code = readFileSync(join(__dirname, '../src/ui/sound', list), 'utf8');
    expect(code.match(/'([\w-]+)': require/)?.[1]).toBe('intro');
  }
});

it('ينقال مرة، والتخطي يوقفه، وبدون موسيقى', () => {
  const feel = load(false);
  feel.intro();
  expect(log).toEqual(['intro']);
  feel.introCut();
  feel.introCut();
  expect(log).toEqual(['intro', 'stop intro']);
});

it('المكتوم من قبل ما يسمع شي', () => {
  const feel = load(true);
  feel.intro();
  feel.introCut();
  expect(log).toEqual([]);
});
