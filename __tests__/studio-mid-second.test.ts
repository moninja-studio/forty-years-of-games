/** معايير 3ب بيد وسط، على بذور ما انضبطت عليها الأرقام. */
import { range } from './managers';
import { checkStudio } from './studio';

checkStudio('بذور ثانية 30001–30200', range(30001, 30200), 'mid');
