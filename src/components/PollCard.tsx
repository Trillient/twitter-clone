import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Poll, PollAnswer } from '../types';
import { Ionicons } from '@expo/vector-icons';
import { mockUsers, mockCurrentUser } from '../utils/mockData';

interface PollCardProps {
  poll: Poll;
  onVote: (pollId: string, optionId: string) => void;
}

export default function PollCard({ poll, onVote }: PollCardProps) {
  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes, 0);
  const userVotedOption = poll.options.find((opt) =>
    opt.voters.includes(mockCurrentUser.id)
  );

  // Calculate average net worth for each option
  const calculateAverageNetWorth = (optionId: string): number => {
    const voters = poll.options.find((opt) => opt.id === optionId)?.voters || [];
    if (voters.length === 0) return 0;

    const voterNetWorths = voters.map((userId) => {
      const user = mockUsers.find((u) => u.id === userId);
      return user?.netWorth || 0;
    });

    const sum = voterNetWorths.reduce((acc, nw) => acc + nw, 0);
    return sum / voters.length;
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

  const formatTime = (date: Date): string => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d`;
    if (hours > 0) return `${hours}h`;
    if (minutes > 0) return `${minutes}m`;
    return 'now';
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {poll.user.displayName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.displayName}>{poll.user.displayName}</Text>
            {poll.user.cryptoVerified && (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedText}>₿</Text>
              </View>
            )}
            <Text style={styles.username}>@{poll.user.username}</Text>
            <Text style={styles.time}>· {formatTime(poll.createdAt)}</Text>
          </View>
          <Text style={styles.netWorth}>{formatNetWorth(poll.user.netWorth)}</Text>
        </View>
      </View>
      <Text style={styles.question}>{poll.question}</Text>
      <View style={styles.options}>
        {poll.options.map((option) => {
          const percentage =
            totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;
          const avgNetWorth = calculateAverageNetWorth(option.id);
          const isSelected = option.voters.includes(mockCurrentUser.id);

          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.option,
                isSelected && styles.optionSelected,
              ]}
              onPress={() => onVote(poll.id, option.id)}
              disabled={userVotedOption !== undefined}
            >
              <View style={styles.optionContent}>
                <Text style={styles.optionText}>{option.text}</Text>
                <View style={styles.optionStats}>
                  <Text style={styles.optionPercentage}>
                    {percentage.toFixed(1)}%
                  </Text>
                  {avgNetWorth > 0 && (
                    <Text style={styles.optionNetWorth}>
                      Avg: {formatNetWorth(avgNetWorth)}
                    </Text>
                  )}
                </View>
              </View>
              <View style={styles.optionBar}>
                <View
                  style={[
                    styles.optionBarFill,
                    { width: `${percentage}%` },
                    isSelected && styles.optionBarFillSelected,
                  ]}
                />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.voteCount}>
        {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  header: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1DA1F2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  displayName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginRight: 4,
  },
  verifiedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#f7931a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  verifiedText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  username: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
  },
  time: {
    fontSize: 14,
    color: '#666',
  },
  netWorth: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1DA1F2',
  },
  question: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
    lineHeight: 26,
  },
  options: {
    gap: 12,
    marginBottom: 12,
  },
  option: {
    borderWidth: 2,
    borderColor: '#e1e8ed',
    borderRadius: 8,
    padding: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  optionSelected: {
    borderColor: '#1DA1F2',
    backgroundColor: '#e8f5fe',
  },
  optionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  optionText: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
  },
  optionStats: {
    alignItems: 'flex-end',
  },
  optionPercentage: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1DA1F2',
  },
  optionNetWorth: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  optionBar: {
    height: 4,
    backgroundColor: '#e1e8ed',
    borderRadius: 2,
    overflow: 'hidden',
  },
  optionBarFill: {
    height: '100%',
    backgroundColor: '#1DA1F2',
  },
  optionBarFillSelected: {
    backgroundColor: '#1DA1F2',
  },
  voteCount: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
});

