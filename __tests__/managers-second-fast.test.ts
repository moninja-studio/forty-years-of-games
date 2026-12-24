/** معيار الفريق 2 على بذور ما انضبطت عليها الأرقام، بسرعة يد الوثيقة. */
import { checkManagers, HANDS } from './managers';
import { range } from './play';

checkManagers('بذور ثانية 20001–20400', range(20001, 20400), HANDS.slice(0, 1));
