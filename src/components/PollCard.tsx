import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Poll, PollAnswer } from '../types';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { formatNetWorth, getNetWorthStyle } from '../utils/netWorth';

interface PollCardProps {
  poll: Poll;
  onVote: (pollId: string, optionId: string) => void;
}

export default function PollCard({ poll, onVote }: PollCardProps) {
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes, 0);
  const userVotedOption = user ? poll.options.find((opt) =>
    opt.voters.includes(user.id)
  ) : undefined;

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
    <View style={[styles.container, { borderBottomColor: theme.colors.border }]}>
      <View style={styles.header}>
        {poll.user.avatar ? (
          <Image source={{ uri: poll.user.avatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: '#888' }]}>
            <Ionicons name="person" size={20} color="#fff" />
          </View>
        )}
        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text style={[styles.displayName, { color: theme.colors.text }]}>{poll.user.displayName}</Text>
            {poll.user.cryptoVerified && (
              <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                <Text style={styles.verifiedText}>₿</Text>
              </View>
            )}
            <Text style={[styles.username, { color: theme.colors.textSecondary }]}>@{poll.user.username}</Text>
            <Text style={[styles.time, { color: theme.colors.textSecondary }]}>· {formatTime(poll.createdAt)}</Text>
          </View>
          <Text style={[styles.netWorth, getNetWorthStyle(poll.user.netWorth, isDark)]}>{formatNetWorth(poll.user.netWorth)}</Text>
        </View>
      </View>
      <Text style={[styles.question, { color: theme.colors.text }]}>{poll.question}</Text>
      <View style={styles.options}>
        {poll.options.map((option) => {
          const percentage =
            totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;
          const avgNetWorth = option.averageNetWorth || 0;
          const isSelected = user ? option.voters.includes(user.id) : false;
          const avgNetWorthStyle = avgNetWorth > 0 ? getNetWorthStyle(avgNetWorth, isDark) : null;

          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.option,
                { borderColor: theme.colors.border },
                isSelected && { borderColor: theme.colors.primary, backgroundColor: theme.colors.surface },
              ]}
              onPress={() => onVote(poll.id, option.id)}
            >
              <View style={styles.optionContent}>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{option.text}</Text>
                <View style={styles.optionStats}>
                  <Text style={[styles.optionPercentage, { color: theme.colors.primary }]}>
                    {percentage.toFixed(1)}%
                  </Text>
                  {avgNetWorth > 0 && (
                    <Text style={[styles.optionNetWorth, avgNetWorthStyle]}>
                      Avg: {formatNetWorth(avgNetWorth)}
                    </Text>
                  )}
                </View>
              </View>
              <View style={[styles.optionBar, { backgroundColor: theme.colors.border }]}>
                <View
                  style={[
                    styles.optionBarFill,
                    { width: `${percentage}%`, backgroundColor: theme.colors.primary },
                  ]}
                />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={[styles.voteCount, { color: theme.colors.textSecondary }]}>
        {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderBottomWidth: 1,
  },
  header: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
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
    marginRight: 4,
  },
  verifiedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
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
    marginRight: 4,
  },
  time: {
    fontSize: 14,
  },
  netWorth: {
    fontSize: 14,
    fontWeight: '600',
  },
  question: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
    lineHeight: 26,
  },
  options: {
    gap: 12,
    marginBottom: 12,
  },
  option: {
    borderWidth: 2,
    borderRadius: 8,
    padding: 12,
    position: 'relative',
    overflow: 'hidden',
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
    fontWeight: '500',
  },
  optionStats: {
    alignItems: 'flex-end',
  },
  optionPercentage: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionNetWorth: {
    fontSize: 12,
    marginTop: 2,
  },
  optionBar: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  optionBarFill: {
    height: '100%',
  },
  voteCount: {
    fontSize: 14,
    marginTop: 8,
  },
});

