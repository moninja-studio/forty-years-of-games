/** أصوات «إلين ما أفلس» من لحظات feel.ts لين الجهاز، وموسيقى الفرصة الأخيرة، وما بقى صوت بدون لحظة. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { musicFor, MUSIC_LEVEL, type Scene } from '../src/ui/sound/mix';
import { SOUNDS } from '../src/ui/sound/table';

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

it.each([
  ['bagOn', 'bagOn'],
  ['bagBack', 'bagBack-1'],
  ['lost', 'lost'],
  ['bagWon', 'bagWon'],
  ['bagLost', 'bagLost'],
  ['lastChance', 'lastChance'],
  ['saved', 'saved'],
  ['deskFree', 'deskFree-1'],
] as const)('%s: صوته مرة وحدة، والكتم يسكته', (moment, file) => {
  load()[moment]();
  expect(log).toEqual([file]);
  load(true)[moment]();
  expect(log).toEqual([]);
});

it('كل صوت في الجدول له لحظة تناديه في feel.ts: ما ندفع حجم صوت ما ينسمع', () => {
  const code = readFileSync(join(__dirname, '../src/ui/feel.ts'), 'utf8');
  const eras = ['era', 'era-2001']; // من ERA_SOUND
  expect(Object.keys(SOUNDS).filter((e) => !eras.includes(e) && !code.includes(`'${e}'`))).toEqual([]);
});

const at = (screen: Scene['screen'], final: boolean): Scene => ({ screen, era: 'depth', first: false, final });

it('ليل الفرصة الأخيرة ساكت، والطاولة طبلتها بعيدة، والعادي ما يتغير', () => {
  for (const s of ['shop', 'choose', 'review'] as const) {
    expect(musicFor(at(s, true), {}).track).toBeNull();
    expect(musicFor(at(s, false), {}).track).not.toBeNull();
  }
  expect(musicFor(at('make', true), {})).toEqual({ track: 'music-backing-2001', level: MUSIC_LEVEL.urgent });
});

it('من الإفلاس الأول لين «نجوت!»: الموسيقى تروح مع الخسارة، وما ترجع إلا بعد النور', () => {
  const feel = load();
  feel.scene(at('review', false));
  feel.broke();
  feel.scene(at('shop', true));
  feel.lastChance();
  feel.scene(at('choose', true));
  expect(log).toEqual(['music music-backing-2001 0', 'broke', 'music null 0', 'lastChance']);
  log.length = 0;
  clock = 5000;
  feel.scene(at('make', true));
  feel.scene(at('review', true));
  feel.saved();
  expect(log).toEqual(['music music-backing-2001 0', 'music null 0', 'saved', `music music-backing-2001 ${SOUNDS.saved.seconds}`]);
  log.length = 0;
  feel.scene(at('shop', false));
  expect(log).toEqual(['music music-full-2001 0']);
});

it('«نجوت!» تقص رنة الختم اللي قبلها', () => {
  const feel = load();
  feel.hit();
  clock = 300;
  feel.saved();
  expect(log).toEqual(['hit', 'duck', 'stop hit', 'saved']);
});
