import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, Platform, Easing } from "react-native";

interface IntroBackdropProps {
  /**
   * Optional callback fired once the full-page circle expansion finishes settling.
   */
  onSettled?: () => void;
}

/**
 * Full-page intro animation: starts on #000000 with paired crimson & charcoal
 * circles that expand across the viewport and settle into a unified #121215 canvas.
 */
export function IntroBackdrop({ onSettled }: IntroBackdropProps) {
  const expandAnim = useRef(new Animated.Value(0)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    Animated.timing(expandAnim, {
      toValue: 1,
      duration: 950,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: isNative
    }).start(({ finished }) => {
      if (finished && onSettled) onSettled();
    });
  }, [expandAnim, isNative, onSettled]);

  // Top dark-charcoal circle expands to fill the entire screen in #121215
  const charcoalScale = expandAnim.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0.3, 2.2, 24]
  });

  const charcoalTranslateY = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-34, 0]
  });

  // Lower crimson circle pulses outward then dissolves cleanly into the #121215 backdrop
  const crimsonScale = expandAnim.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [0.45, 3.8, 16]
  });

  const crimsonOpacity = expandAnim.interpolate({
    inputRange: [0, 0.25, 0.72, 1],
    outputRange: [0.95, 0.85, 0.28, 0]
  });

  const crimsonTranslateY = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [34, 0]
  });

  return (
    <View style={styles.root} pointerEvents="none">
      {/* Expanding Mahindra Crimson pulse circle */}
      <Animated.View
        style={[
          styles.crimsonCircle,
          {
            opacity: crimsonOpacity,
            transform: [{ translateY: crimsonTranslateY }, { scale: crimsonScale }]
          }
        ]}
      />

      {/* Expanding #121215 Charcoal circle that settles into the full-screen canvas */}
      <Animated.View
        style={[
          styles.charcoalCircle,
          {
            transform: [{ translateY: charcoalTranslateY }, { scale: charcoalScale }]
          }
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#000000",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    zIndex: 0
  },
  charcoalCircle: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#121215"
  },
  crimsonCircle: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#C94A3E"
  }
});
