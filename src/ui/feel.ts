/**
 * إحساس اللعب: كل لحظة لها اسم واحد هنا، ومعها اهتزازها وصوتها. الشاشات تنادي اللحظة وبس.
 * - الاهتزاز: expo-haptics. على الويب يستعمل navigator.vibrate (أو حيلة iOS)، وإذا ما كان متاح ما يصير شي.
 * - الصوت: src/ui/sound، وجدوله في docs/studio/AUDIO.md.
 * أي خطأ ينبلع: الاثنين زينة، وما يوقفون اللعب أبداً.
 */
import * as Haptics from 'expo-haptics';
import type { Era } from '../data/balance';
import { sound } from './sound';
import { ERA_SOUND, type Scene } from './sound/mix';
import { SCALE_STEPS, SOUNDS } from './sound/table';

/** عناوين نهاية 2008 القديمة. الباقي منها أصواتها: «رقم جديد!» ياخذ وحدة. */
type Grade = 'legend' | 'success' | 'survived';

/** نوتات العد في النهاية: السلم، وفوقه نوتات tally. */
const NOTES = SCALE_STEPS + SOUNDS.tally.files.length;

/**
 * المتصفح يمنع الاهتزاز قبل أول لمسة، ويكتبها خطأ في الكونسول (شاشة النهاية تنفتح من المحفوظ بدون لمسة).
 * الصوت عنده نفس الحارس في out.web.ts. في التطبيق الأصلي ما فيه userActivation، فيهتز على طول.
 */
const touched = () => (globalThis.navigator as { userActivation?: { hasBeenActive: boolean } } | undefined)?.userActivation?.hasBeenActive ?? true;

function safe(run: () => Promise<void>): void {
  try {
    if (!touched()) return;
    run().catch(() => {});
  } catch {
    // غير متاح على هذا الجهاز
  }
}

const select = () => safe(() => Haptics.selectionAsync());
const soft = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));
const light = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
const medium = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
const warning = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
const success = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

export const feel = {
  /** أول لمسة في الانترو: عيون النينجا تنفتح، وينقال اسم الاستوديو. */
  intro() {
    medium();
    sound.play('intro');
  },
  /** اللاعب تخطى الانترو: الكلام يذوب. */
  introCut() {
    sound.stop('intro');
  },

  // ----- اليد -----
  /** مسكت مهمة أو موظف أو مرشّح. */
  pick() {
    select();
    sound.play('pick');
  },
  /** ضغطت زر أخضر. */
  tap() {
    sound.play('pick');
  },
  /** إفلات صحيح على موظف من نفس التخصص: النوتة الجاية من اللحن. */
  match() {
    medium();
    sound.play('match');
  },
  /** إفلات مقبول على موظف من غير تخصصه. */
  offMatch() {
    light();
    sound.play('off');
  },
  /** الموظف مشغول، أو شي ما ينقبل في الدكّان. */
  reject() {
    warning();
    sound.play('reject');
  },

  // ----- الأبحاث (3ب) -----
  /** المحرك خلّص مهمة: متقنة، فلها نوتتها من اللحن، وترسه يدور تحتها. */
  engine() {
    medium();
    sound.play('match');
    sound.play('engine');
  },
  /** لمبة من اللي جابها الراجع من المركز وصلت المحرك. nth = ترتيبها من 1: كل وحدة أعلى. */
  lampOn(nth: number) {
    soft();
    sound.play('lamp', nth);
  },
  /** المحرك كبر. */
  engineUp() {
    success();
    sound.play('level');
  },
  /** المركز صار لك. */
  centre() {
    success();
    sound.play('centre');
  },
  /** موظف دخل المركز. */
  send() {
    medium();
    sound.play('send');
  },
  /** رجع من المركز لمكتبه، لحاله أو بيدك. */
  comeHome() {
    soft();
    sound.play('home');
  },

  // ----- جهازك (3ب، خطوة 2) -----
  /** القطعة ركبت مكانها على الجهاز. nth = 1 إلى 3: كل وحدة أعلى من اللي قبلها. */
  part(nth: number) {
    success();
    sound.play('part', nth);
  },
  /** القطعة الرابعة ركبت: الجهاز اكتمل. */
  consoleDone() {
    success();
    sound.play('ready');
  },
  /** رجع لمكانه على الرف بعد احتفاله. */
  dock() {
    soft();
    sound.play('dock');
  },

  // ----- عادية ولا كبيرة -----
  /** الكيس نزل على رف لعبة: صارت كبيرة. صوته مؤقت (AUDIO.md بدون ملف له). */
  bagOn() {
    medium();
    sound.play('shelve');
  },
  /** الكيس رجع مكانه جنب العنوان. */
  bagBack() {
    soft();
    sound.play('pick');
  },

  // ----- الصناعة -----
  /** لمست غلاف، ومهامه تنكب على الطاولة. */
  choose() {
    medium();
    sound.play('pour');
  },
  /** مهمة وصلت للعبة. */
  land() {
    soft();
    sound.play('land');
  },
  /** آخر جزء من الوقت بدأ أو خلص. */
  urgent(on: boolean) {
    sound.urgent(on);
  },
  /** أول عملة تجي من لعبة قديمة، مرة في الجولة. الشهور اللي بعدها بدون صوت: 11 إلى 16 مرة في كل لعبة. */
  firstIncome() {
    sound.play('pay');
  },
  /** كنت تنتظر، وفضى واحد: نبضة في اليد. بدون صوت لين مسؤول الصوت: مهمته نفسها لها صوتها لما توصل. */
  deskFree() {
    soft();
  },
  /** نبضة من حلقة الوقت في آخره. */
  tick() {
    sound.play('tick');
  },
  /** الوقت خلص وباقي مهام. */
  timeUp() {
    sound.play('timeup');
  },
  /** كل المهام ركبت قبل الوقت. */
  allDone() {
    sound.play('done');
  },

  // ----- التقييم والحساب -----
  /** لمست ناقد: ورقته بدت تنقلب، أو تلفزيونه بدت شاشته تتبدل (من 2001). */
  turn(tv: boolean) {
    sound.play(tv ? 'tv' : 'flip');
  },
  /** الورقة بانت درجتها. */
  flip() {
    select();
  },
  /** الجمهور كان يبيها: العداد ينط لمرة ونص. */
  wanted() {
    medium();
    sound.play('pay');
  },
  /** عداد المبيعات بدأ. */
  sales() {
    sound.play('sales');
  },
  /** اللاعب اختصر العداد. */
  salesCut() {
    sound.stop('sales');
  },
  /** ختم «ضربة!». */
  hit() {
    success();
    sound.play('hit');
  },
  /** راتب وصل لموظف. */
  pay() {
    sound.play('pay');
  },
  /** لوحة «خسّرتك» انضربت على الشاشة. صوتها مؤقت: أقرب الموجود. */
  lost() {
    warning();
    sound.play('land');
  },
  /** كيس الكبيرة رجع مع الختم. مؤقت. */
  bagWon() {
    sound.play('pay');
  },
  /** كيس الكبيرة طاح وراح. مؤقت. */
  bagLost() {
    medium();
    sound.play('timeup');
  },
  /** البنك عطاه لعبة أخيرة: الأنوار تنطفي واللافتة تنزل. مؤقت. */
  lastChance() {
    warning();
    sound.play('risk');
  },
  /** ضرب في فرصته الأخيرة: النور يرجع. مؤقت. */
  saved() {
    success();
    sound.play('sign');
  },
  /** خلص الحساب بدون ضربة. */
  plain() {
    sound.play('plain');
  },
  /** الرصيد نزل تحت الصفر. */
  broke() {
    warning();
    sound.play('broke');
  },

  // ----- الدكّان -----
  /** الغلاف استقر على الرف. */
  shelve() {
    soft();
    sound.play('shelve');
  },
  /** سنة جديدة على التقويم. الشهور تنقلب بدون صوت: كل ثانيتين كثير. */
  year() {
    sound.play('year');
  },
  /** موظف راح للدورة. */
  train() {
    medium();
    sound.play('train');
  },
  /** رجع من الدورة بنجمة. */
  graduate() {
    soft();
    sound.play('graduate');
  },
  /** مرشّح قعد على مكتبه. */
  hire() {
    medium();
    sound.play('hire');
  },
  /** اللي بيدك يخاطر بالاستوديو. */
  risk() {
    warning();
    sound.play('risk');
  },
  /** دفعت التوسعة، والجدران تنفتح. */
  walls() {
    success();
    sound.play('walls');
  },
  /** لافتة «المحل لك!» نزلت، أو «الدور لك!» (جرس المصعد). */
  sign(hq: number) {
    success();
    sound.play(hq >= 2 ? 'floor' : 'sign');
  },
  /** لافتة العصر الجديد نزلت، وبعدها تدخل أغنيته. */
  era(id: Era['id']) {
    success();
    const { arrive } = ERA_SOUND[id];
    if (arrive) sound.play(arrive);
  },

  // ----- النهاية -----
  /** ضربة على الرف تنعد. nth = كم وصل العد من كم: كل وحدة أعلى من اللي قبلها، وإذا الضربات أكثر من النوتات تتوزع عليها. */
  tally(count: number, total: number) {
    soft();
    const nth = Math.ceil((count * Math.min(total, NOTES)) / total);
    if (nth <= SCALE_STEPS) sound.play('match', nth);
    else sound.play('tally', nth - SCALE_STEPS); // الجولة أطول من السلم: نوتات أعلى منه
  },
  /** العنوان نزل. */
  win(grade: Grade) {
    if (grade === 'survived') medium();
    else success();
    sound.play(`win-${grade}`);
  },
  /** شبّاك الدكّان بدأ ينزل. */
  shutter() {
    sound.play('shutter');
  },
  /** الشبّاك وصل الأرض. */
  shut() {
    warning();
  },

  /** الشاشة تغيّرت: الموسيقى تتبعها. */
  scene(scene: Scene) {
    sound.scene(scene);
  },
};
