import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { F } from '../theme';

const LOGO = require('../../assets/logo.png');
const EXIT_DURATION = 600;

type SplashScreenProps = {
  canExit: boolean;
  onAnimationComplete: () => void;
};

export default function SplashScreen({ canExit, onAnimationComplete }: SplashScreenProps) {
  const { width, height } = useWindowDimensions();
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.82);
  const glowOpacity = useSharedValue(0.08);
  const glowScale = useSharedValue(0.92);
  const nameOpacity = useSharedValue(0);
  const nameOffset = useSharedValue(8);
  const lineScale = useSharedValue(0);
  const sloganOpacity = useSharedValue(0);
  const sloganOffset = useSharedValue(12);
  const exitOpacity = useSharedValue(1);
  const exitScale = useSharedValue(1);

  React.useEffect(() => {
    logoOpacity.value = withDelay(120, withTiming(1, { duration: 900 }));
    logoScale.value = withDelay(
      120,
      withSequence(
        withTiming(1.025, { duration: 650, easing: Easing.out(Easing.cubic) }),
        withTiming(1, { duration: 250, easing: Easing.out(Easing.cubic) }),
      ),
    );
    glowOpacity.value = withDelay(
      950,
      withRepeat(
        withSequence(
          withTiming(0.16, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.08, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
    glowScale.value = withDelay(
      950,
      withRepeat(
        withSequence(
          withTiming(1.08, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.92, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
    nameOpacity.value = withDelay(820, withTiming(1, { duration: 700, easing: Easing.out(Easing.ease) }));
    nameOffset.value = withDelay(820, withTiming(0, { duration: 700, easing: Easing.out(Easing.ease) }));
    lineScale.value = withDelay(1250, withTiming(1, { duration: 700, easing: Easing.out(Easing.ease) }));
    sloganOpacity.value = withDelay(1380, withTiming(1, { duration: 700, easing: Easing.out(Easing.ease) }));
    sloganOffset.value = withDelay(1380, withTiming(0, { duration: 700, easing: Easing.out(Easing.ease) }));
  }, [
    glowOpacity,
    glowScale,
    lineScale,
    logoOpacity,
    logoScale,
    nameOffset,
    nameOpacity,
    sloganOffset,
    sloganOpacity,
  ]);

  React.useEffect(() => {
    if (!canExit) return;

    exitOpacity.value = withTiming(
      0,
      { duration: EXIT_DURATION, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(onAnimationComplete)();
      },
    );
    exitScale.value = withTiming(1.015, {
      duration: EXIT_DURATION,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [canExit, exitOpacity, exitScale, onAnimationComplete]);

  const splashStyle = useAnimatedStyle(() => ({
    opacity: exitOpacity.value,
    transform: [{ scale: exitScale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: glowScale.value }],
  }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));
  const nameStyle = useAnimatedStyle(() => ({
    opacity: nameOpacity.value,
    transform: [{ translateY: nameOffset.value }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: lineScale.value }],
  }));
  const sloganStyle = useAnimatedStyle(() => ({
    opacity: sloganOpacity.value,
    transform: [{ translateY: sloganOffset.value }],
  }));

  const brandFontSize = Math.min(70, Math.max(43, width * 0.115));
  const personalFontSize = Math.min(31, Math.max(20, width * 0.05));

  return (
    <Animated.View style={[styles.container, splashStyle]}>
      <StatusBar hidden />
      <View style={[styles.content, { transform: [{ translateY: -height * 0.02 }, { scale: height < 540 ? 0.76 : 1 }] }]}>
        <View style={styles.brand}>
          <View style={styles.mark}>
            <View pointerEvents="none" style={styles.logoGlowArea}>
              <Animated.View style={[styles.logoGlow, glowStyle]}>
                <Svg width="100%" height="100%" viewBox="0 0 120 120">
                  <Defs>
                    <RadialGradient id="splashLogoGlow">
                      <Stop offset="0%" stopColor="#DF0816" stopOpacity="0.15" />
                      <Stop offset="100%" stopColor="#DF0816" stopOpacity="0" />
                    </RadialGradient>
                  </Defs>
                  <Circle cx="60" cy="60" r="60" fill="url(#splashLogoGlow)" />
                </Svg>
              </Animated.View>
            </View>
            <Animated.Image
              source={LOGO}
              resizeMode="contain"
              style={[styles.logo, logoStyle]}
              accessibilityLabel="Logo VSFIT Personal"
            />
          </View>
          <Animated.View style={[styles.brandRow, { marginTop: -height * 0.043 }, nameStyle]}>
            <Text style={[styles.brandRed, { fontSize: brandFontSize }]}>VSFIT</Text>
            <Text style={[styles.brandLight, { fontSize: personalFontSize }]}>Personal</Text>
          </Animated.View>
        </View>
        <Animated.View style={[styles.divider, { width: Math.min(width * 0.72, 304) }, lineStyle]} />
        <Animated.Text style={[styles.slogan, sloganStyle]}>
          Treinos que guiam de verdade.
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '90%',
    maxWidth: 512,
    alignItems: 'center',
  },
  brand: {
    width: '100%',
    alignItems: 'center',
  },
  mark: {
    width: '82%',
    maxWidth: 368,
    aspectRatio: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlow: {
    width: '42%',
    aspectRatio: 1,
  },
  logoGlowArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: '100%',
    height: '100%',
    shadowColor: '#D50916',
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  brandRed: {
    color: '#E20A17',
    fontFamily: F.dispX,
    fontStyle: 'italic',
    fontWeight: '800',
    letterSpacing: -4,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 12,
    transform: [{ skewX: '-5deg' }],
  },
  brandLight: {
    color: '#FFFFFF',
    fontFamily: F.dispS,
    fontStyle: 'italic',
    fontWeight: '600',
    letterSpacing: 0.3,
    marginLeft: 10,
  },
  divider: {
    height: 1,
    marginTop: 22,
    backgroundColor: '#BD0B15',
    shadowColor: '#D00814',
    shadowOpacity: 0.4,
    shadowRadius: 9,
  },
  slogan: {
    color: '#A8A8A8',
    fontFamily: F.bodyS,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2.2,
    marginTop: 16,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
