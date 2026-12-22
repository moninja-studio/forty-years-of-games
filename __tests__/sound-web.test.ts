/** تشغيل الويب على متصفح وهمي: سياق الصوت ينقطع أو يتأخر في النوم، واللعبة لازم ترجع تنسمع بدون ما تنفجر الأصوات. */
jest.mock('../src/ui/sound/files', () => ({ SOUND_FILES: { 'pick-1': 'data:,AAAA', 'music-full': 'data:,AAAA', 'music-full-2001': 'data:,AAAA' } }));
import { createOut } from '../src/ui/sound/out.web';

type State = 'suspended' | 'running' | 'interrupted';
class Param {
  value = 1;
  setTargetAtTime() {}
  setValueAtTime() {}
  cancelScheduledValues() {}
}
class Source {
  buffer = null;
  loop = false;
  started = false;
  stopped = false;
  connect<T>(to: T): T {
    return to;
  }
  when = 0;
  offset = 0;
  start(when = 0, offset = 0) {
    Object.assign(this, { when, offset });
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}

/** سفاري يغيّر state بعد شوي من suspend وresume، مو بنفس اللحظة. */
const LAG = 30;
class FakeContext {
  static last: FakeContext;
  state: State = 'suspended';
  currentTime = 0;
  destination = {};
  sources: Source[] = [];
  /** مكالمة شغالة: resume ما ينفع. */
  call = false;
  constructor() {
    FakeContext.last = this;
  }
  private node() {
    const p = () => new Param();
    return { gain: p(), threshold: p(), knee: p(), ratio: p(), attack: p(), release: p(), connect: <T>(to: T): T => to };
  }
  createDynamicsCompressor = () => this.node();
  createGain = () => this.node();
  createBufferSource() {
    const s = new Source();
    this.sources.push(s);
    return s;
  }
  private later(state: State) {
    return new Promise<void>((ok) => setTimeout(() => ((this.state = this.call ? 'interrupted' : state), ok()), LAG));
  }
  resume = () => (this.call ? new Promise<void>(() => {}) : this.later('running'));
  suspend = () => this.later('suspended');
}
class FakeOffline {
  decodeAudioData(_: ArrayBuffer, ok: (b: unknown) => void) {
    ok({});
    return Promise.resolve();
  }
}

const page = { visibilityState: 'visible', listeners: [] as (() => void)[], addEventListener: (_: string, fn: () => void) => void page.listeners.push(fn) };
const touch = () => page.listeners.forEach((fn) => fn());

async function ready() {
  page.listeners = [];
  page.visibilityState = 'visible';
  const out = createOut();
  await jest.advanceTimersByTimeAsync(10); // الفك
  touch();
  await jest.advanceTimersByTimeAsync(100);
  expect(FakeContext.last.state).toBe('running');
  return { out, ctx: FakeContext.last };
}

beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(globalThis, { AudioContext: FakeContext, OfflineAudioContext: FakeOffline, document: page });
});
afterEach(() => jest.useRealTimers());

it('مكالمة واللاعب يكمّل يلعب: الأصوات ما تتكدس وتنفجر مع بعض لما يرجع الصوت', async () => {
  const { out, ctx } = await ready();
  ctx.call = true;
  ctx.state = 'interrupted';
  for (let i = 0; i < 20; i++) {
    touch();
    out.play('pick-1');
    await jest.advanceTimersByTimeAsync(400);
  }
  expect(ctx.sources.filter((s) => s.started && !s.stopped).length).toBeLessThanOrEqual(3);
  await jest.advanceTimersByTimeAsync(1500);
  expect(ctx.sources.filter((s) => s.started && !s.stopped)).toEqual([]);
  // انتهت المكالمة: أول لمسة ترجّعه، وصوتها يطلع
  ctx.call = false;
  touch();
  out.play('pick-1');
  await jest.advanceTimersByTimeAsync(2000);
  expect(ctx.state).toBe('running');
  expect(ctx.sources.at(-1)).toMatchObject({ started: true, stopped: false });
});

it('فك الكتم لحظة ما ينام الصوت يصحّيه', async () => {
  const { out, ctx } = await ready();
  out.awake(false);
  await jest.advanceTimersByTimeAsync(600 + LAG / 2); // انطلب النوم، والحالة لسه running
  out.awake(true);
  await jest.advanceTimersByTimeAsync(500);
  expect(ctx.state).toBe('running');
});

it('الصفحة تنخفي وترجع بسرعة: الصوت يرجع بدون لمسة', async () => {
  const { out, ctx } = await ready();
  page.visibilityState = 'hidden';
  out.awake(false);
  await jest.advanceTimersByTimeAsync(LAG / 2);
  page.visibilityState = 'visible';
  out.awake(true);
  await jest.advanceTimersByTimeAsync(500);
  expect(ctx.state).toBe('running');
});

it('لافتة 2001 وأغنية 1993 شغّالة: القديمة توقف، والجديدة تدخل على موعدها ومن أولها', async () => {
  const { out, ctx } = await ready();
  out.music('music-full', 0);
  ctx.currentTime = 20;
  out.music('music-full-2001', 2.8);
  const [old, fresh] = ctx.sources;
  expect(old.stopped).toBe(true);
  expect(fresh.when).toBeCloseTo(22.8);
  expect(fresh.offset).toBeCloseTo(0.1); // LOOP_PAD: أول الحلقة
});
