/** منطق الصوت النقي: ترتيب النوتات، والنسخ، والأولويات، والموسيقى، والكتم. الأصوات نفسها ما تنسمع هنا. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { admit, createMixer, createPicker, MAX_VOICES, musicFor, muteStore, PRIORITY, REPEAT_MS, type Live, type Out, type Scene } from '../src/ui/sound/mix';
import { ERA_MUSIC_AT, SOUNDS, TUNE, type SoundEvent } from '../src/ui/sound/table';

const scene = (screen: Scene['screen'], music = false, first = false): Scene => ({ screen, music, first });

/** جهاز وهمي يسجّل كل نداء. */
function rig({ saved = null as string | null, broken = false } = {}) {
  const log: string[] = [];
  const box: Record<string, string> = saved === null ? {} : { 'sound-muted': saved };
  let t = 0;
  const out: Out = {
    supported: true,
    play: (file) => (log.push(file), { stop: () => log.push(`stop ${file}`) }),
    music: (track, delay) => log.push(`music ${track} ${delay}`),
    musicLevel: () => {},
    duck: () => log.push('duck'),
    awake: (on) => log.push(`awake ${on}`),
  };
  const storage = () => {
    if (broken) throw new Error('SecurityError');
    return { getItem: (k: string) => box[k] ?? null, setItem: (k: string, v: string) => void (box[k] = v) };
  };
  const mixer = createMixer(out, () => t, muteStore(storage));
  return { mixer, box, wait: (ms: number) => (t += ms), take: () => log.splice(0) };
}

describe('النسخ واللحن', () => {
  it('كل إفلات صحيح يعزف النوتة الجاية من لحن الدكّان، ويلف', () => {
    const p = createPicker();
    const played = Array.from({ length: TUNE.length + 2 }, () => p.next('match'));
    expect(played).toEqual([...TUNE, TUNE[0], TUNE[1]].map((i) => `match-${i + 1}`));
    p.rewind();
    expect(p.next('match')).toBe(`match-${TUNE[0] + 1}`);
  });

  it('عدّ الضربات يطلع درجة درجة وما يقدّم اللحن', () => {
    const p = createPicker();
    expect([1, 2, 3, 8, 9].map((n) => p.next('match', n))).toEqual(['match-1', 'match-2', 'match-3', 'match-8', 'match-8']);
    expect(p.next('match')).toBe(`match-${TUNE[0] + 1}`);
  });

  it('باقي النسخ تدور بالترتيب وكل حدث لحاله', () => {
    const p = createPicker();
    expect(['pick', 'pick', 'off', 'pick', 'pick'].map((e) => p.next(e as SoundEvent))).toEqual(['pick-1', 'pick-2', 'off-1', 'pick-3', 'pick-1']);
  });

  it('كل ملف في الجدول موجود ومربوط على الويب والجوال', () => {
    const root = join(__dirname, '..');
    for (const list of ['files.ts', 'files.web.ts']) {
      const code = readFileSync(join(root, 'src/ui/sound', list), 'utf8');
      const wired = new Map([...code.matchAll(/'([\w-]+)': require\('\.\.\/\.\.\/\.\.\/([^']+)'\)/g)].map((m) => [m[1], m[2]]));
      const files = [...Object.values(SOUNDS).flatMap((s) => [...s.files] as string[]), 'music-full', 'music-backing'];
      expect([...wired.keys()].sort()).toEqual(files.sort());
      for (const path of wired.values()) expect(existsSync(join(root, path))).toBe(true);
    }
    for (const i of TUNE) expect(SOUNDS.match.files[i]).toBeDefined();
  });
});

describe('الزحمة', () => {
  const live = (event: SoundEvent, start: number, end = 5000): Live => ({ event, start, end });

  it(`${MAX_VOICES} مع بعض، والسابع يشيل الأقل أهمية ثم الأقدم`, () => {
    const five = [live('hit', 0), live('sales', 1), live('land', 2), live('pick', 3), live('land', 4)];
    expect(admit(five, 'match', 100)).toEqual({});
    const six = [...five, live('match', 5)];
    expect(admit(six, 'match', 100)).toEqual({ drop: six[2] });
    expect(admit(six, 'land', 100)).toEqual({ drop: six[2] });
  });

  it('صوت ثانوي ما يشيل أهم منه، والمهم يدخل دايماً', () => {
    const six = Array.from({ length: 6 }, (_, i) => live('hit', i));
    expect(admit(six, 'land', 100)).toBeNull();
    expect(admit(six, 'reject', 100)).toEqual({ drop: six[0] });
  });

  it('اللي خلص ما ينحسب، ونفس الحدث ما ينعاد بنفس اللحظة', () => {
    const six = Array.from({ length: 6 }, (_, i) => live('hit', i, 50));
    expect(admit(six, 'land', 100)).toEqual({});
    expect(admit([live('land', 100)], 'land', 100 + REPEAT_MS - 1)).toBeNull();
    expect(admit([live('land', 100)], 'land', 100 + REPEAT_MS)).toEqual({});
  });

  it('نتيجة حركة اليد ما تنقطع بصوت ثانوي', () => {
    for (const e of ['match', 'off', 'reject'] as const) expect(PRIORITY[e]).toBe(1);
    const r = rig();
    ['hit', 'sales', 'match', 'train', 'tick', 'flip'].forEach((e) => r.mixer.play(e as SoundEvent));
    r.take();
    r.mixer.play('off');
    expect(r.take()).toEqual(['off-1', 'stop sales']);
  });
});

describe('الموسيقى', () => {
  it('ما تشتغل قبل 1993 في أي شاشة', () => {
    for (const s of ['choose', 'make', 'review', 'shop', 'over'] as const) expect(musicFor(scene(s), {}).track).toBeNull();
  });

  it('لافتة 1993 تدخلها على الضربة، والانتقال للاختيار ما يعيدها', () => {
    const r = rig();
    r.mixer.scene(scene('shop'));
    r.mixer.play('era');
    expect(r.take()).toEqual(['era', `music music-full ${ERA_MUSIC_AT}`]);
    r.mixer.scene(scene('choose', true));
    expect(r.take()).toEqual([]);
  });

  it('لو طلع من الدكّان قبل اللافتة، تدخل في الاختيار', () => {
    const r = rig();
    r.mixer.scene(scene('shop'));
    r.mixer.scene(scene('choose', true));
    expect(r.take()).toEqual(['music music-full 0']);
  });

  it('الصناعة والتقييم بدون اللحن، وآخر الوقت أهدأ', () => {
    const make = musicFor(scene('make', true), {});
    expect(make.track).toBe('music-backing');
    expect(musicFor(scene('make', true), { urgent: true }).level).toBeLessThan(make.level);
    const r = rig();
    r.mixer.scene(scene('make', true));
    r.take();
    r.mixer.urgent(true);
    r.mixer.urgent(false);
    r.mixer.scene(scene('review', true));
    expect(r.take()).toEqual([]); // نفس الحلقة مكمّلة
  });

  it('الإفلاس يسكتها، والفوز يرجعها بعد لحنه، والجولة الجديدة توقفها وترجع اللحن لأوله', () => {
    const r = rig();
    r.mixer.play('match');
    r.mixer.scene(scene('review', true));
    r.take();
    r.mixer.play('broke');
    expect(r.take()).toEqual(['broke', 'music null 0']);
    r.mixer.scene(scene('over', true));
    r.mixer.play('shutter');
    expect(r.take()).toEqual(['shutter']);
    r.mixer.scene(scene('over', true));
    r.mixer.play('win-legend');
    expect(r.take()).toEqual(['win-legend', `music music-full ${SOUNDS['win-legend'].seconds}`]);
    r.wait(1000);
    r.wait(4000); // اللحن خلص
    r.mixer.scene(scene('choose', false, true));
    r.mixer.play('match');
    expect(r.take()).toEqual(['music null 0', `match-${TUNE[0] + 1}`]);
  });
});

describe('الكتم والخلفية', () => {
  it('يسكت كل شي وينحفظ، ويرجّع الموسيقى لما يشتغل', () => {
    const r = rig();
    const heard = jest.fn();
    r.mixer.subscribe(heard);
    r.mixer.scene(scene('shop', true));
    r.mixer.play('hit');
    r.take();
    r.mixer.setMuted(true);
    expect(r.take()).toEqual(['stop hit', 'music null 0', 'awake false']);
    expect(r.box['sound-muted']).toBe('1');
    r.mixer.play('match');
    r.mixer.scene(scene('choose', true));
    r.mixer.play('era');
    expect(r.take()).toEqual([]);
    r.mixer.setMuted(false);
    expect(r.take()).toEqual(['awake true', 'music music-full 0']);
    expect(r.box['sound-muted']).toBe('0');
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('«جولة جديدة» تقطع لحن النهاية، والأصوات الثانية تكمّل', () => {
    const r = rig();
    r.mixer.scene(scene('over', true));
    r.mixer.play('match', 1);
    r.mixer.play('win-legend');
    r.mixer.play('pick');
    r.take();
    r.mixer.scene(scene('choose', false, true));
    expect(r.take()).toEqual(['stop win-legend', 'music null 0']);
  });

  it('يبدأ مكتوم إذا كان محفوظ', () => {
    const r = rig({ saved: '1' });
    expect(r.mixer.muted()).toBe(true);
    r.mixer.play('pick');
    expect(r.take()).toEqual(['awake false']);
  });

  it('يشتغل لو التخزين ممنوع', () => {
    const r = rig({ broken: true });
    expect(r.mixer.muted()).toBe(false);
    r.mixer.setMuted(true);
    expect(r.mixer.muted()).toBe(true);
    expect(muteStore(() => undefined).load()).toBe(false);
  });

  it('الصفحة المنخفية ساكتة، وترجع بدون ما تصحّي المكتوم', () => {
    const r = rig();
    r.mixer.setHidden(true);
    r.mixer.play('tick');
    r.mixer.setHidden(false);
    expect(r.take()).toEqual(['awake false', 'awake true']);
    r.mixer.setMuted(true);
    r.mixer.setHidden(true);
    r.mixer.setHidden(false);
    expect(r.take()).toEqual(['awake false', 'awake false', 'awake false']);
  });

  it('عداد المبيعات ينقطع لما اللاعب يختصره، وغيره يكمّل', () => {
    const r = rig();
    r.mixer.play('sales');
    r.mixer.play('hit');
    r.take();
    r.mixer.stop('sales');
    r.mixer.stop('sales');
    expect(r.take()).toEqual(['stop sales']);
  });
});
