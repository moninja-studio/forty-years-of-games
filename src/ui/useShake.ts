import { useRef } from 'react';
import { Animated } from 'react-native';
import { feel } from './feel';
import { USE_NATIVE_DRIVER } from './theme';

/** هزّة الرفض: «لا» بدون كلام. refuse يهزّ وينبّه باليد والصوت. */
export function useShake(): { shake: Animated.Value; refuse(): void } {
  const shake = useRef(new Animated.Value(0)).current;
  const refuse = () => {
    feel.reject();
    const step = (toValue: number) => Animated.timing(shake, { toValue, duration: 50, useNativeDriver: USE_NATIVE_DRIVER });
    Animated.sequence([-6, 6, -4, 4, 0].map(step)).start();
  };
  return { shake, refuse };
}
