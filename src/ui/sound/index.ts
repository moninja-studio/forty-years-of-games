/** صوت اللعبة. الشاشات ما تناديه مباشرة: كل لحظة لها اسم في feel.ts، ومعها اهتزازها. */
import { AppState } from 'react-native';
import { createMixer, muteStore } from './mix';
import { createOut } from './out';

// في التطبيق الأصلي ما فيه تخزين (بدون مكتبة زيادة): الاختيار يبقى لين يتقفل التطبيق
const storage = () => (globalThis as { localStorage?: globalThis.Storage }).localStorage;

export const sound = createMixer(createOut(), Date.now, muteStore(storage));

AppState.addEventListener('change', (state) => sound.setHidden(state !== 'active'));
