import React from 'react';
import { View, Text, Image, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { User } from '../types';

interface AvatarProps {
  user?: {
    avatar?: string | null;
    username?: string;
    displayName?: string;
  } | null;
  size?: number;
  style?: ViewStyle;
}

export default function Avatar({ user, size = 40, style }: AvatarProps) {
  const { theme } = useTheme();
  const borderRadius = size / 2;
  const fontSize = size * 0.5; // Increased font size slightly for better visibility

  // Force anonymity: Ignore user.avatar for now as requested
  /*
  if (user?.avatar) {
    return (
      <Image
        source={{ uri: user.avatar }}
        style={[
          styles.image,
          { width: size, height: size, borderRadius },
          style,
        ]}
      />
    );
  }
  */

  const initial = (user?.displayName?.[0] || user?.username?.[0] || '?').toUpperCase();

  const backgroundColor = '#e1e8ed'; // Generic grey background
  const initialColor = '#00ba7c'; // Green hue for initial

  return (
    <View
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor,
        },
        style,
      ]}
    >
      <Text style={[styles.initial, { fontSize, color: initialColor }]}>
        {initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: '#E1E8ED',
  },
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  initial: {
    fontWeight: '700',
  },
});

