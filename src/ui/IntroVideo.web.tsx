import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Intro, usePageColor } from './Intro';
import { sound } from './sound';
import { bytesOf, uriOf } from './sound/bytes';
import { FONTS } from './theme';

/** الفيديو داخل الحزمة، فما ينتظر الشبكة. ونفسه ملف جنب الصفحة: احتياط للمتصفح اللي يرفض تشغيله من الذاكرة. */
const MOVIE: unknown = require('../../public/intro.mp4');
const FILE = './intro.mp4';
/** نفس إطار النوم. يطلع لما المتصفح يرفض يبدأ الفيديو قبل اللمسة (آيفون في وضع توفير الطاقة). */
const ASLEEP_SHOT: unknown = require('../../assets/intro-asleep.jpg');

/** النينجا هبط ونايم: هنا الفيديو يوقف ينتظر اللمسة (ثواني). */
const ASLEEP = 1.3;
/** لو الفيديو ما بدأ خلال هذا، نعرض الانترو المرسوم بداله. */
const GIVE_UP_MS = 4000;
/** بعد اللمسة: لو علّق الفيديو ما نحبس اللاعب. */
const LONGEST_MS = 8000;
const FADE_MS = 350;
/** تكمل اللوحة فوقه شوي بعد ما تختفي: اللمسة الزايدة ما تختار لعبة. */
const GUARD_MS = 300;
const GROUND = 'linear-gradient(#22222F, #1B1C27)';
const RATIO = 9 / 16;
/** شاشة أعرض من الفيديو شوي (سفاري بأشرطته): الفيديو يعبّي العرض، وينقص من فوق وتحت لين هذا القدر. فوق وتحت خلفية بس. */
const CROP = 0.18;
/** غير كذا يطلع كامل، وطرفه يذوب في الخلفية على هذا القدر من طوله. */
const MELT = 0.12;

interface Props {
  onLeave(): void;
  onDone(): void;
}

/**
 * انترو الاستوديو (فيديو المدير، 2026-12-24): النينجا يهبط نايم بدون صوت، ويوقف لين تلمسه، وبعدها يكمّل بصوته.
 * اللمسة الثانية تتخطاه. والكتم المحفوظ يسكته.
 */
export function IntroVideo({ onLeave, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 9, height: 16 });
  const video = useRef<HTMLVideoElement>(null);
  const prompt = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string>();
  const [still, setStill] = useState(false);
  const [state, setState] = useState<'start' | 'drop' | 'asleep' | 'playing' | 'leaving' | 'drawn'>('start');
  const now = useRef(state);
  const go = useCallback((next: typeof state) => {
    now.current = next;
    setState(next);
  }, []);

  const leave = useCallback(() => {
    if (now.current === 'leaving') return;
    go('leaving');
    onLeave();
    const v = video.current;
    if (v) v.muted = true;
    setTimeout(() => {
      v?.pause();
      onDone();
    }, FADE_MS + GUARD_MS);
  }, [go, onDone, onLeave]);

  useEffect(() => {
    let url: string | undefined;
    let here = true;
    // آيفون: زر الصامت يسكت الانترو مثل باقي اللعبة، وموسيقى اللاعب ما تنقطع
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    bytesOf(uriOf(MOVIE))
      .then((bytes) => {
        if (here) setSrc((url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }))));
      })
      .catch(() => here && setSrc(FILE));
    // الصفحة مفتوحة في الخلفية: المتصفح يأجّل الفيديو لين تنفتح، فالعد يبدأ وقتها
    let t: ReturnType<typeof setTimeout> | undefined;
    const count = () => {
      clearTimeout(t);
      if (!document.hidden) t = setTimeout(() => now.current === 'start' && go('drawn'), GIVE_UP_MS);
    };
    count();
    document.addEventListener('visibilitychange', count);
    return () => {
      here = false;
      clearTimeout(t);
      document.removeEventListener('visibilitychange', count);
      if (url) URL.revokeObjectURL(url);
    };
  }, [go]);

  // مقاس الانترو نفسه مو النافذة: هوامش النوتش (index.html) تصغّره عنها
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setSize(entry!.contentRect));
    watcher.observe(root.current!);
    return () => watcher.disconnect();
  }, []);

  // نطلب التشغيل بأنفسنا وما ننتظر canplay: آيفون ما يحمّل الفيديو لين ينطلب
  useEffect(() => {
    const v = video.current;
    if (!src || !v) return;
    if (now.current === 'asleep') return; // الاحتياط وصل والنينجا نايم: اللمسة تشغّله
    if (now.current === 'playing') {
      // الاحتياط وصل بعد اللمسة: يكمّل من النوم بصوته
      v.currentTime = ASLEEP;
      v.play().catch(leave);
      return;
    }
    v.defaultMuted = true; // React يكتب muted كخاصية بس، وسفاري يبي السمة قبل ما يسمح بالتشغيل
    v.muted = true;
    v.play().then(
      () => now.current === 'start' && go('drop'),
      (e: Error) => {
        if (e.name !== 'NotAllowedError' || now.current !== 'start') return; // ملف ما ينقرا: يجي في onError
        setStill(true);
        go('asleep');
      },
    );
  }, [go, leave, src]);

  const sleep = useCallback(() => {
    const v = video.current!;
    v.pause();
    // الصفحة كانت في الخلفية والفيديو سبقنا: يرجع لمكان النوم
    if (v.currentTime > ASLEEP + 0.25) v.currentTime = ASLEEP;
    go('asleep');
  }, [go]);

  // يوقف على النوم. timeupdate كل ربع ثانية ويفوّت، فنراقب كل إطار
  useEffect(() => {
    if (state !== 'drop') return;
    let frame = 0;
    const watch = () => {
      if (video.current!.currentTime >= ASLEEP) sleep();
      else frame = requestAnimationFrame(watch);
    };
    watch();
    return () => cancelAnimationFrame(frame);
  }, [sleep, state]);

  // «المس الشاشة» تنبض عشان ما تبان الشاشة معلّقة
  useEffect(() => {
    if (state !== 'asleep' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const beat = prompt.current!.animate([{ opacity: 1 }, { opacity: 0.45 }], { duration: 800, delay: 600, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    return () => beat.cancel();
  }, [state]);

  useEffect(() => {
    if (state !== 'playing') return;
    const t = setTimeout(leave, LONGEST_MS);
    return () => clearTimeout(t);
  }, [leave, state]);

  usePageColor(state !== 'leaving' && state !== 'drawn', GROUND);

  if (state === 'drawn') return <Intro onLeave={onLeave} onDone={onDone} />;

  const press = () => {
    const v = video.current;
    if (!v || now.current === 'start' || now.current === 'leaving') return;
    if (now.current === 'playing') return leave();
    go('playing');
    v.muted = sound.muted();
    if (still) v.currentTime = ASLEEP;
    // ملف ما ينقرا يجي في onError، وهناك الاحتياط
    v.play().catch((e: Error) => e.name === 'NotAllowedError' && leave());
  };

  const failed = () => {
    if (now.current === 'leaving') return;
    // بعد اللمسة: الاحتياط بس لو الفيديو ما بدأ لسه (الصورة قدّامه)
    if (src !== FILE && (now.current !== 'playing' || still)) {
      if (now.current === 'asleep') setStill(true);
      setSrc(FILE);
    } else if (now.current === 'playing') leave();
    else go('drawn');
  };

  const ended = () => {
    if (now.current === 'playing') leave();
    else if (now.current === 'drop') sleep();
  };

  const wide = (width / RATIO) * (1 - CROP) > height;
  const long = wide ? height * RATIO : width / RATIO;
  const gap = ((wide ? width : height) - long) / 2;
  const fill: CSSProperties = {
    position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: gap > 0 ? 'contain' : 'cover', pointerEvents: 'none',
    transform: state === 'leaving' ? 'scale(1.12)' : 'none', transition: `transform ${FADE_MS}ms ease-in`,
  };
  // إطار بلون الخلفية فوق طرف الفيديو. القص (mask) على الإطار مو على الفيديو: سفاري يتعب مع فيديو مقصوص
  const melt = `linear-gradient(to ${wide ? 'right' : 'bottom'}, #000 ${gap}px, transparent ${gap + long * MELT}px, transparent ${gap + long * (1 - MELT)}px, #000 ${gap + long}px)`;
  return (
    <div
      ref={root}
      data-testid="intro"
      role="button"
      tabIndex={0}
      aria-label={state === 'playing' ? 'MoNinja Studio' : 'MoNinja Studio، المس الشاشة'}
      onClick={press}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && press()}
      style={{
        position: 'absolute', inset: 0, zIndex: 10, overflow: 'hidden', cursor: 'pointer', outline: 'none', background: GROUND,
        opacity: state === 'leaving' ? 0 : 1, transition: `opacity ${FADE_MS}ms ease-out`,
      }}
    >
      <video
        ref={video}
        src={src}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        onEnded={ended}
        onError={failed}
        onTimeUpdate={(e) => still && e.currentTarget.currentTime > ASLEEP && setStill(false)}
        style={fill}
      />
      {still && <img src={uriOf(ASLEEP_SHOT)} alt="" style={fill} />}
      {gap > 1 && <div style={{ ...fill, transform: 'none', background: GROUND, maskImage: melt, WebkitMaskImage: melt }} />}
      <span
        ref={prompt}
        style={{
          position: 'absolute', left: 0, right: 0, bottom: '12%', textAlign: 'center', fontFamily: FONTS.display, fontSize: 20, lineHeight: '32px', color: '#F6F1E7',
          pointerEvents: 'none', visibility: state === 'asleep' ? 'visible' : 'hidden',
        }}
      >
        المس الشاشة
      </span>
    </div>
  );
}
