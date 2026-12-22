/**
 * إحساس اللعب: كل لحظة لها اسم واحد هنا، ومعها اهتزازها وصوتها. الشاشات تنادي اللحظة وبس.
 * - الاهتزاز: expo-haptics. على الويب يستعمل navigator.vibrate (أو حيلة iOS)، وإذا ما كان متاح ما يصير شي.
 * - الصوت: src/ui/sound، وجدوله في docs/studio/AUDIO.md.
 * أي خطأ ينبلع: الاثنين زينة، وما يوقفون اللعب أبداً.
 */
import * as Haptics from 'expo-haptics';
import type { Grade } from '../engine/run';
import { sound } from './sound';
import type { Scene } from './sound/mix';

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
  /** لمست ورقة ناقد، وبدت تنقلب. */
  turn() {
    sound.play('flip');
  },
  /** الورقة بانت درجتها. */
  flip() {
    select();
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
  /** ورقة التقويم تنقلب. */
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
  /** لافتة «المحل لك!» نزلت. */
  sign() {
    success();
    sound.play('sign');
  },
  /** لافتة العصر الجديد نزلت، وبعدها تدخل أول موسيقى. */
  era() {
    success();
    sound.play('era');
  },

  // ----- النهاية -----
  /** ضربة على الرف تنعد. nth = كم وصل العد: كل وحدة أعلى من اللي قبلها. */
  tally(nth: number) {
    soft();
    sound.play('match', nth);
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
