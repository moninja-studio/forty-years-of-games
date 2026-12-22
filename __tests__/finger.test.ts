/**
 * QA: السحب يتبع الإصبع اللي مسك المهمة بس.
 * قبل الإصلاح كان مكان الإفلات = متوسط كل الأصابع على الشاشة (centroid من PanResponder)،
 * فلو لمس إصبع ثاني الشاشة وأنت تسحب، المهمة تروح لمكتب بالنص ما قصدته.
 */
import { DRAG_SLOP, fingerMoved, rectAt, startFinger, trackFinger } from '../src/ui/finger';

const pt = (identifier: number, pageX: number, pageY: number) => ({ identifier, pageX, pageY });

describe('السحب يتبع الإصبع الأول', () => {
  test('إصبع ثاني على الشاشة ما يحرّك المهمة', () => {
    const f = startFinger({ ...pt(1, 100, 400), touches: [pt(1, 100, 400)] });
    // الأول يروح لمكتب الرسّام (60،750)، والثاني على مكتب ثاني (320،750)
    trackFinger(f, { ...pt(2, 320, 750), touches: [pt(1, 60, 750), pt(2, 320, 750)] });
    expect([f.x, f.y]).toEqual([60, 750]); // مو المتوسط (190،750)
  });

  test('حركة الإصبع الثاني لحاله ما تغيّر شي', () => {
    const f = startFinger({ ...pt(1, 100, 400), touches: [pt(1, 100, 400)] });
    trackFinger(f, { ...pt(2, 300, 300), touches: [pt(1, 100, 400), pt(2, 300, 300)] });
    expect([f.x, f.y]).toEqual([100, 400]);
    expect(fingerMoved(f)).toBe(false);
  });

  test('بعد ما يرتفع الإصبع الأول، مكانه الأخير هو مكان الإفلات', () => {
    const f = startFinger({ ...pt(1, 100, 400), touches: [pt(1, 100, 400)] });
    trackFinger(f, { ...pt(1, 60, 750), touches: [pt(1, 60, 750), pt(2, 320, 750)] });
    // الإصبع الأول ارتفع، والثاني بس يتحرك
    trackFinger(f, { ...pt(2, 330, 700), touches: [pt(2, 330, 700)] });
    // نهاية آخر إصبع (الثاني)
    trackFinger(f, { ...pt(2, 330, 700), touches: [], changedTouches: [pt(2, 330, 700)] });
    expect([f.x, f.y]).toEqual([60, 750]);
    expect(fingerMoved(f)).toBe(true);
  });

  test('الإفلات بالإصبع الأول نفسه ياخذ مكانه من changedTouches', () => {
    const f = startFinger({ ...pt(7, 100, 400), touches: [pt(7, 100, 400)] });
    trackFinger(f, { ...pt(7, 120, 500), touches: [], changedTouches: [pt(7, 120, 500)] });
    expect([f.x, f.y]).toEqual([120, 500]);
  });

  test('الماوس (ويب): لمسة وحدة بدون قوائم لمس', () => {
    const f = startFinger(pt(0, 10, 10));
    trackFinger(f, { ...pt(0, 40, 50), touches: [pt(0, 40, 50)] });
    trackFinger(f, { ...pt(0, 45, 55), touches: [], changedTouches: [pt(0, 45, 55)] });
    expect([f.x, f.y]).toEqual([45, 55]);
    const g = startFinger({ pageX: 5, pageY: 5 });
    trackFinger(g, { pageX: 9, pageY: 9 });
    expect([g.x, g.y]).toEqual([9, 9]);
  });

  test('حركة صغيرة (≤ DRAG_SLOP) ما تنحسب سحبة', () => {
    const f = startFinger(pt(1, 100, 100));
    trackFinger(f, { ...pt(1, 102, 102), touches: [pt(1, 102, 102)] });
    expect(fingerMoved(f)).toBe(false);
    trackFinger(f, { ...pt(1, 100 + DRAG_SLOP, 101), touches: [pt(1, 100 + DRAG_SLOP, 101)] });
    expect(fingerMoved(f)).toBe(true);
  });
});

describe('وش تحت الإصبع (rectAt)', () => {
  // 5 مكاتب في المحل على 320: عرض 55 وبينهم 5، والتسامح 8 يتداخل
  const desks = [0, 1, 2, 3, 4].map((i) => ({ x: 12 + i * 60, y: 400, w: 55, h: 100 }));

  test('الإصبع على حافة مكتب: ياخذه هو، مو جاره اللي قبله في القائمة', () => {
    for (const [i, d] of desks.entries()) {
      for (const x of [d.x, d.x + d.w / 2, d.x + d.w]) expect([x, rectAt(desks, x, 450, 8)]).toEqual([x, i]);
    }
  });

  test('بين مكتبين: الأقرب', () => {
    expect(rectAt(desks, 69, 450, 8)).toBe(0);
    expect(rectAt(desks, 70, 450, 8)).toBe(1);
  });

  test('برا التسامح، أو مكان ما انقاس (مكتب مليان مثلاً): ولا شي', () => {
    expect(rectAt(desks, 160, 391, 8)).toBeNull();
    expect(rectAt(desks, 160, 392, 8)).toBe(2);
    expect(rectAt([undefined, desks[1]], 20, 450, 8)).toBeNull();
    expect(rectAt([undefined, desks[1]], 90, 450, 8)).toBe(1);
  });

  // دور في عمارة على 320: صفين (4 ثم 3 بالنص)، وبينهم 6. التسامح 8 يتداخل من فوق ومن تحت ومن الزاوية
  const floor = [
    ...[0, 1, 2, 3].map((i) => ({ x: 12 + i * 75, y: 300, w: 70, h: 88 })),
    ...[0, 1, 2].map((i) => ({ x: 49.5 + i * 75, y: 394, w: 70, h: 88 })),
  ];

  test('صفين: كل نقطة على مكتب له هو، والنقطة بينهم للأقرب، حتى لو نص الثاني أقرب بالعرض', () => {
    for (const [i, d] of floor.entries()) {
      for (const x of [d.x, d.x + d.w / 2, d.x + d.w]) for (const y of [d.y, d.y + d.h / 2, d.y + d.h]) expect([x, y, rectAt(floor, x, y, 8)]).toEqual([x, y, i]);
    }
    expect(rectAt(floor, 100, 390, 8)).toBe(1); // تحت مكتب 1 بنقطتين، ونص مكتب 4 أقرب بالعرض بس حافته أبعد
    expect(rectAt(floor, 100, 392, 8)).toBe(4);
    // قوة غاشمة: ولا مكان يروح لمكتب فيه غيره أقرب
    for (let x = 0; x <= 320; x += 3) {
      for (let y = 285; y <= 495; y += 3) {
        const far = floor.map((r) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h)));
        const hit = rectAt(floor, x, y, 8);
        if (hit === null) expect(floor.every((r) => x < r.x - 8 || x > r.x + r.w + 8 || y < r.y - 8 || y > r.y + r.h + 8)).toBe(true);
        else expect(far[hit]).toBe(Math.min(...far));
      }
    }
  });
});
