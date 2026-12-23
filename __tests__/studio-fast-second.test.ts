/** معايير 3ب على بذور ما انضبطت عليها الأرقام، بيد الوثيقة. */
import { range } from './managers';
import { checkStudio } from './studio';

checkStudio('بذور ثانية 30001–30200', range(30001, 30200), 'fast');
