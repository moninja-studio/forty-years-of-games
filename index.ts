import { I18nManager } from 'react-native';
import { registerRootComponent } from 'expo';

import App from './App';

// RTL: عربي من اليمين لليسار. التغيير الكامل يتطلب إعادة تشغيل التطبيق مرة بعد أول تثبيت.
I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

registerRootComponent(App);
