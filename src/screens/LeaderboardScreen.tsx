import React from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { User } from '../types';
import { mockUsers } from '../utils/mockData';

export default function LeaderboardScreen() {
  const sortedUsers = [...mockUsers].sort(
    (a, b) => b.netWorth - a.netWorth
  );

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
    <View style={styles.userRow}>
      <View style={styles.rankSection}>
        <Text style={styles.rank}>#{index + 1}</Text>
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.displayName}>{item.displayName}</Text>
        <Text style={styles.username}>@{item.username}</Text>
      </View>
      <View style={styles.netWorthSection}>
        <Text style={styles.netWorth}>{formatNetWorth(item.netWorth)}</Text>
        {item.cryptoVerified && (
          <View style={styles.verifiedBadge}>
            <Text style={styles.verifiedText}>₿</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={sortedUsers}
        renderItem={({ item, index }) => renderUser({ item, index })}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Net Worth Leaderboard</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  rankSection: {
    width: 50,
    alignItems: 'center',
  },
  rank: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  displayName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  username: {
    fontSize: 14,
    color: '#666',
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
    color: '#000',
  },
  verifiedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#f7931a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

