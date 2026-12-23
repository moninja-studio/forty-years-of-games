/** معايير 3ب باليد البطيئة (سحبة كل 1.5–2.5 ث)، على المجموعتين. */
import { range } from './managers';
import { checkStudio } from './studio';

checkStudio('بذور المعيار 1–200', range(1, 200), 'slow');
checkStudio('بذور ثانية 30001–30200', range(30001, 30200), 'slow');
