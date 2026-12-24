/** أدوات مشتركة بين اختبارات الجولة: يلعب شغلة، ويوصل لدكّان في وقت معيّن. */
import { makeByHand, playProject, studioPolicy, type HandSpeed } from '../src/engine/bots';
import { advance, type Project } from '../src/engine/project';
import { chooseGenre, createRun, nextGame, settle, yearAt, type Genre, type Run, type ShelfGame } from '../src/engine/run';

export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
export const openOf = (run: Run): Genre[] => run.covers.filter((c) => !c.locked).map((c) => c.genre);
/** أول غلاف مفتوح وما يلمع: مبيعاته على الجدول بدون «مرة ونص». */
export const plainCover = (run: Run): Genre => openOf(run).find((g) => g !== run.wanted)!;

/** لعبة على الرف، بدون ما تنلعب. */
export const shelfGame = (genre: Genre, released: number, more: Partial<ShelfGame> = {}): ShelfGame => ({
  genre, name: `${genre} ${released}`, year: yearAt(Math.max(0, released - 1)), released, average: 7, hit: false, sales: 140, size: 'normal', ...more,
});

/** يخلّص المشروع الحالي بدون ولا سحبة (أسوأ لعبة ممكنة، وبمهلتها كاملة) ويحاسب. */
export function idle(run: Run, genre: Genre = plainCover(run)): void {
  if (chooseGenre(run, genre) !== 'ok') throw new Error(`${genre} ما ينختار`);
  advance(run.current!.project, run.current!.project.totalTicks);
  settle(run);
}

/** يخلّص المشروع الحالي بالبوت الذكي ويحاسب، وفلوسه ما تنقص عن cash (إلا إذا خلصت الجولة). */
export function play(run: Run, genre: Genre = openOf(run)[0], cash = -Infinity): void {
  makeByHand(run, genre, { rngState: run.seed });
  settle(run);
  if (!run.outcome) run.cash = Math.max(run.cash, cash);
}

/** في أول دكّان يحقق الشرط، ومعه رصيد. كل ألعابه بالبوت الذكي وفريق البداية. */
export function shopWhen(seed: number, ready: (run: Run) => boolean, cash = 500): Run {
  const run = createRun(seed);
  for (;;) {
    play(run, undefined, 500);
    if (run.outcome) throw new Error('خلصت الجولة قبل الدكّان المطلوب');
    if (ready(run)) {
      run.cash = cash;
      return run;
    }
    nextGame(run);
  }
}
export const afterGames = (n: number) => (run: Run) => run.shelf.length === n;
export const fromYear = (year: number) => (run: Run) => yearAt(run.month) >= year;

/** يخلّص مشروع بالبوت الذكي بيد ثابتة. */
export function work(p: Project, hand: HandSpeed = [0.8, 0.8]): void {
  const ticks = Math.round(hand[0] * 20);
  playProject(p, studioPolicy, { rngState: 1 }, () => ticks, ticks);
}
