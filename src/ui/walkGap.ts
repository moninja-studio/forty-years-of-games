/** بطاقة الدرجة تحت الغلاف («9.7»): أعرض من غلاف الرصيف الصغير. */
export const WALK_TAG = 33;
const WALK_GAP = 12;
/** ما بين ألعاب الرصيف بعد الإفلاس: يضيق إذا الصف مليان، عشان طرفه ما يطلع من الشاشة. */
export const walkGap = (width: number, cols: number, cover: number): number => Math.max(0, Math.min(WALK_GAP, Math.floor((width - cols * Math.max(cover, WALK_TAG)) / Math.max(1, cols - 1))));
