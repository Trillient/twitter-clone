import React, { useState, useEffect, memo, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { User } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { apiClient } from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';

export default function LeaderboardScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [sortedUsers, setSortedUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation();
  const previousRanksRef = useRef<Record<string, number>>({});

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const users = await apiClient.getUsers();
      const transformedUsers: User[] = users.map((u: any) => ({
        id: u.id,
        username: u.username,
        displayName: u.display_name,
        avatar: u.avatar,
        netWorth: parseFloat(u.net_worth),
        cryptoVerified: Boolean(u.crypto_verified),
        btcAddress: u.btc_address,
      }));
      const newSorted = transformedUsers.sort((a, b) => b.netWorth - a.netWorth);
      // compute and store ranks for movement indicators
      const newRanks: Record<string, number> = {};
      newSorted.forEach((u, idx) => { newRanks[u.id] = idx; });
      previousRanksRef.current = previousRanksRef.current || {};
      setSortedUsers(newSorted);
      // store after set to compare on next refresh
      previousRanksRef.current = newRanks;
    } catch (error) {
      console.error('Error loading users:', error);
      Alert.alert('Error', 'Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  };

  const formatNetWorth = (amount: number): string => {
    if (amount >= 1000000) {
      return `$${(amount / 1000000).toFixed(2)}M`;
    }
    if (amount >= 1000) {
      return `$${(amount / 1000).toFixed(2)}K`;
    }
    return `$${amount.toFixed(2)}`;
  };

  const getMedalEmoji = (index: number): string => {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
    return '';
  };

  const getRankColor = (index: number) => {
    if (index === 0) return '#FFD700'; // Gold
    if (index === 1) return '#C0C0C0'; // Silver
    if (index === 2) return '#CD7F32'; // Bronze
    return theme.colors.textSecondary;
  };

  const getTier = (value: number): { label: string; colors: string[] } => {
    if (value >= 1000000) return { label: 'Diamond', colors: ['#2E3192', '#1BFFFF'] };
    if (value >= 250000) return { label: 'Platinum', colors: ['#3a7bd5', '#00d2ff'] };
    if (value >= 50000) return { label: 'Gold', colors: ['#FDC830', '#F37335'] };
    if (value >= 10000) return { label: 'Silver', colors: ['#bdc3c7', '#2c3e50'] };
    return { label: 'Bronze', colors: ['#D1913C', '#FFD194'] };
  };

  const getNextTierInfo = (value: number) => {
    const tiers = [
      { name: 'Bronze', min: 0, next: 10000 },
      { name: 'Silver', min: 10000, next: 50000 },
      { name: 'Gold', min: 50000, next: 250000 },
      { name: 'Platinum', min: 250000, next: 1000000 },
      { name: 'Diamond', min: 1000000, next: Infinity },
    ];
    const t = tiers.findLast(t => value >= t.min) || tiers[0];
    const nextTarget = t.next;
    const progress = nextTarget === Infinity ? 1 : Math.max(0, Math.min(1, (value - t.min) / (nextTarget - t.min)));
    return { tier: t.name, progress, nextTarget };
  };

  const ChangePill = memo(({ userId, index }: { userId: string; index: number }) => {
    const prev = previousRanksRef.current[userId];
    if (prev === undefined) return null;
    const delta = prev - index; // positive if moved up
    if (delta === 0) return null;
    const up = delta > 0;
    const color = up ? '#00ba7c' : theme.colors.error;
    const icon = up ? 'trending-up-outline' : 'trending-down-outline';
    return (
      <View style={[styles.changePill, { borderColor: color }]}>
        <Ionicons name={icon as any} size={12} color={color} />
        <Text style={[styles.changePillText, { color }]}>{Math.abs(delta)}</Text>
      </View>
    );
  });

  const ProgressToNextTier = memo(({ value }: { value: number }) => {
    const { progress } = getNextTierInfo(value);
    return (
      <View style={[styles.progressOuter, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <View style={[styles.progressInner, { width: `${Math.round(progress * 100)}%`, backgroundColor: theme.colors.primary }]} />
      </View>
    );
  });

  // Small gradient badge showing the user's tier
  const TierBadge = memo(({ amount }: { amount: number }) => {
    const { label, colors } = getTier(amount);
    return (
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tierBadge}>
        <Text style={styles.tierBadgeText}>{label}</Text>
      </LinearGradient>
    );
  });

  // Simplified rank row
  const RankRow = memo(({ item, index }: { item: User; index: number }) => {
    const rank = index + 1;
    const isYou = user && item.id === user.id;

    const handlePress = () => {
      navigation.navigate('UserProfile' as never, { userId: item.id } as never);
    };

    return (
      <TouchableOpacity
        style={[styles.rankRow, { borderBottomColor: theme.colors.border }, isYou && { borderBottomColor: theme.colors.primary }]}
        onPress={handlePress}
        activeOpacity={0.7}
      >
        <View style={styles.rankRowLeft}>
          <Text style={[styles.rankNumber, {
            color: getRankColor(index),
            fontSize: rank <= 2 ? 28 : 18
          }]}>
            {rank <= 3 ? getMedalEmoji(rank - 1) : `#${rank}`}
          </Text>
          <ChangePill userId={item.id} index={index} />
        </View>
        <View style={styles.rankRowMiddle}>
          <Text style={[styles.rankName, { color: theme.colors.text }]} numberOfLines={1}>@{item.username}</Text>
          <View style={styles.rankRowBottom}>
            <TierBadge amount={item.netWorth} />
          </View>
        </View>
        <View style={styles.rankRowRight}>
          <Text style={[styles.rankNetWorth, { color: theme.colors.text }]}>{formatNetWorth(item.netWorth)}</Text>
        </View>
      </TouchableOpacity>
    );
  });

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <TopOverlay height={TOP_INSET} />
      <FlatList
        data={sortedUsers}
        renderItem={({ item, index }) => <RankRow item={item} index={index} />}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 120, paddingTop: TOP_INSET }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  rankRowLeft: {
    width: 60,
    alignItems: 'center',
  },
  rankNumber: {
    fontSize: 18,
    fontWeight: '800',
  },
  changePill: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 999,
  },
  changePillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  rankRowMiddle: {
    flex: 1,
    paddingHorizontal: 12,
  },
  rankName: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  rankRowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rankUsername: {
    fontSize: 14,
    color: '#666',
  },
  rankRowRight: {
    minWidth: 80,
    alignItems: 'flex-end',
  },
  rankNetWorth: {
    fontSize: 16,
    fontWeight: '800',
  },
  tierBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  tierBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});

