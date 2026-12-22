/** معايير 3أ على بذور ما انضبطت عليها الأرقام، بيد الوثيقة. */
import { checkFast } from './depth';
import { range } from './managers';

checkFast('بذور ثانية 30001–30200', range(30001, 30200));
