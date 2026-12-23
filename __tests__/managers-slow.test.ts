/** معيار الفريق 2 على بذور المعيار، بيد أبطأ. */
import { checkManagers, HANDS } from './managers';
import { range } from './play';

checkManagers('بذور المعيار 1–200', range(1, 200), HANDS.slice(1, 2));
