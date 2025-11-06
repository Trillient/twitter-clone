import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { TOP_INSET } from '../constants/layout';

interface TopOverlayProps {
  height?: number;
}

// Renders a natural, soft gradient that fades content into a white cloud.
export default function TopOverlay({ height = TOP_INSET }: TopOverlayProps) {
  const { isDark } = useTheme();

  // An aggressive, multi-stop gradient from transparent to solid.
  // The top 40% is solid, with a faster fade-out below.
  const base = isDark ? '0,0,0' : '255,255,255';
  const rgba = (a: number) => `rgba(${base},${a})`;

  const colors = [
    rgba(1),
    rgba(1),
    rgba(0.9),
    rgba(0.7),
    rgba(0.4),
    rgba(0.1),
    rgba(0),
  ];
  const locations = [0, 0.4, 0.6, 0.75, 0.85, 0.95, 1];


  return (
    <View pointerEvents="none" style={[styles.container, { height }] }>
      <LinearGradient
        colors={colors}
        locations={locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
});


