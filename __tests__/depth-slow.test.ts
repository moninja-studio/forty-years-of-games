/** معايير 3أ باليد البطيئة، على بذور المعيار وعلى بذور ما انضبطت عليها الأرقام. */
import { checkSlow } from './depth';
import { range } from './managers';

checkSlow('بذور المعيار 1–200', range(1, 200));
checkSlow('بذور ثانية 30001–30200', range(30001, 30200));
