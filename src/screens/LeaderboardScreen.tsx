import React, { useState, useEffect } from 'react';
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
import { User } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { apiClient } from '../utils/api';

export default function LeaderboardScreen() {
  const { theme } = useTheme();
  const [sortedUsers, setSortedUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation();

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
      setSortedUsers(transformedUsers.sort((a, b) => b.netWorth - a.netWorth));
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

  const renderUser = ({ item, index }: { item: User; index: number }) => (
    <View style={[styles.userRow, { borderBottomColor: theme.colors.border }]}>
      <View style={styles.rankSection}>
        <Text style={[styles.rank, { color: theme.colors.textSecondary }]}>#{index + 1}</Text>
      </View>
      <View style={styles.userInfo}>
        <Text style={[styles.displayName, { color: theme.colors.text }]}>{item.displayName}</Text>
        <Text style={[styles.username, { color: theme.colors.textSecondary }]}>@{item.username}</Text>
      </View>
      <View style={styles.netWorthSection}>
        <Text style={[styles.netWorth, { color: theme.colors.text }]}>{formatNetWorth(item.netWorth)}</Text>
        {item.cryptoVerified && (
          <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
            <Text style={styles.verifiedText}>₿</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={sortedUsers}
        renderItem={({ item, index }) => renderUser({ item, index })}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
            <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Net Worth Leaderboard</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  rankSection: {
    width: 50,
    alignItems: 'center',
  },
  rank: {
    fontSize: 18,
    fontWeight: '600',
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  displayName: {
    fontSize: 16,
    fontWeight: '600',
  },
  username: {
    fontSize: 14,
    marginTop: 2,
  },
  netWorthSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  netWorth: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  verifiedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

