import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Poll, PollAnswer } from '../types';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { formatNetWorth, getNetWorthStyle } from '../utils/netWorth';

interface PollCardProps {
  poll: Poll;
  onVote: (pollId: string, optionId: string) => void;
  onPress?: (pollId: string) => void;
  onUserPress?: (userId: string) => void;
  onUpvote?: (pollId: string) => void;
  onDownvote?: (pollId: string) => void;
}

export default function PollCard({ poll, onVote, onPress, onUserPress, onUpvote, onDownvote }: PollCardProps) {
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes, 0);
  const userVotedOption = user ? poll.options.find((opt) =>
    opt.voters.includes(user.id)
  ) : undefined;
  const replyCount = (poll as any).replyCount || 0;
  const isUpvoted = !!(poll.upvotedBy && user && poll.upvotedBy.includes(user.id));
  const isDownvoted = !!(poll.downvotedBy && user && poll.downvotedBy.includes(user.id));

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

  // Build consistent net worth badge used across the app.
  const getNetWorthBadgeStyles = (amount: number) => {
    const value = Math.floor(amount);
    let color = theme.colors.text;
    let bg = theme.colors.surface;
    let border = theme.colors.border;
    let fontSize = 16;
    let fontWeight: any = '700';

    if (value <= 0) {
      color = theme.colors.textSecondary;
      bg = isDark ? '#1f2226' : '#eef1f4';
      border = isDark ? '#2f3336' : '#e1e8ed';
    } else if (value <= 25000) {
      color = '#CD7F32';
      bg = isDark ? 'rgba(205,127,50,0.15)' : 'rgba(205,127,50,0.12)';
      border = 'rgba(205,127,50,0.35)';
    } else if (value <= 99999) {
      color = '#C0C0C0';
      bg = isDark ? 'rgba(192,192,192,0.15)' : 'rgba(192,192,192,0.12)';
      border = 'rgba(192,192,192,0.35)';
    } else if (value <= 999999) {
      color = '#FFD700';
      bg = isDark ? 'rgba(255,215,0,0.15)' : 'rgba(255,215,0,0.12)';
      border = 'rgba(255,215,0,0.35)';
      fontSize = 17;
    } else {
      color = '#E5E4E2';
      bg = isDark ? 'rgba(229,228,226,0.18)' : 'rgba(90,90,90,0.08)';
      border = isDark ? 'rgba(229,228,226,0.4)' : 'rgba(120,120,120,0.25)';
      fontSize = 18;
    }

    return {
      container: {
        paddingHorizontal: 10,
        paddingVertical: 2,
        borderRadius: 12,
        borderWidth: 1,
        backgroundColor: bg,
        borderColor: border,
        alignSelf: 'flex-start',
      } as any,
      text: { color, fontSize, fontWeight } as any,
    };
  };

  const shortUsername = (u: string) => (u && u.length > 10 ? u.slice(0, 10) : u);

  return (
    <View style={[styles.container, { borderBottomColor: theme.colors.border }]}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <View style={styles.nameRowOuter}>
            <View style={styles.nameRow}>
              <TouchableOpacity onPress={() => onUserPress?.(poll.user.id)}>
                <Text style={[styles.username, { color: theme.colors.text, fontWeight: '600', fontSize: 16 }]}>@{shortUsername(poll.user.username)}</Text>
              </TouchableOpacity>
              {poll.user.cryptoVerified && (
                <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                  <Text style={styles.verifiedText}>₿</Text>
                </View>
              )}
              <Text style={[styles.time, { color: theme.colors.textSecondary }]}>· {formatTime(poll.createdAt)}</Text>
            </View>
            {(() => {
              const badge = getNetWorthBadgeStyles(poll.user.netWorth);
              return (
                <View style={badge.container}>
                  <Text style={badge.text}>{formatNetWorth(poll.user.netWorth)}</Text>
                </View>
              );
            })()}
          </View>
        </View>
      </View>
      <TouchableOpacity onPress={() => onPress?.(poll.id)} activeOpacity={onPress ? 0.7 : 1}>
        <Text style={[styles.question, { color: theme.colors.text }]}>{poll.question}</Text>
      </TouchableOpacity>
      <View style={styles.options}>
        {poll.options.map((option) => {
          const percentage =
            totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;
          const avgNetWorth = option.averageNetWorth || 0;
          const isSelected = user ? option.voters.includes(user.id) : false;
          const avgNetWorthStyle = avgNetWorth > 0 ? getNetWorthStyle(avgNetWorth, isDark) : null;
          const showStats = totalVotes > 0; // show stats when there are votes regardless of user vote

          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.option,
                { borderColor: theme.colors.border },
                isSelected && { borderColor: theme.colors.primary, backgroundColor: theme.colors.surface },
              ]}
              onPress={() => {
                // Only allow voting if user hasn't voted yet
                if (!userVotedOption) {
                  onVote(poll.id, option.id);
                }
              }}
              disabled={!!userVotedOption}
            >
              <View style={styles.optionContent}>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{option.text}</Text>
                {/* Show stats if poll has votes */}
                {showStats && (
                  <View style={styles.optionStats}>
                    <Text style={[styles.optionNetWorth, avgNetWorthStyle]}>
                      Avg: {formatNetWorth(avgNetWorth)}
                    </Text>
                  </View>
                )}
              </View>
              {/* Progress bar appears when there are votes */}
              {showStats && (
                <View style={[styles.optionBar, { backgroundColor: theme.colors.border }]}>
                  <LinearGradient
                    colors={[ '#0a3d91', '#1d7cf2' ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.optionBarFill, { width: `${percentage}%` }]}
                  />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.bottomRow}>
        <View style={styles.actions}>
          {onUpvote && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onUpvote(poll.id)}
            >
              <Ionicons
                name={isUpvoted ? 'trending-up' : 'trending-up-outline'}
                size={20}
                color={isUpvoted ? '#00ba7c' : theme.colors.textSecondary}
              />
              <Text style={[styles.actionText, { color: theme.colors.textSecondary }, isUpvoted && { color: '#00ba7c' }]}>
                {poll.upvotes ?? 0}
              </Text>
            </TouchableOpacity>
          )}
          {onDownvote && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onDownvote(poll.id)}
            >
              <Ionicons
                name={isDownvoted ? 'trending-down' : 'trending-down-outline'}
                size={20}
                color={isDownvoted ? theme.colors.error : theme.colors.textSecondary}
              />
              <Text style={[styles.actionText, { color: theme.colors.textSecondary }, isDownvoted && { color: theme.colors.error }]}>
                {poll.downvotes ?? 0}
              </Text>
            </TouchableOpacity>
          )}
          {onPress && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onPress(poll.id)}
            >
              <Ionicons name="chatbubble-outline" size={20} color={theme.colors.textSecondary} />
              <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>{replyCount}</Text>
            </TouchableOpacity>
          )}
          <View style={styles.actionButton}>
            <Ionicons name="eye-outline" size={20} color={theme.colors.textSecondary} />
            <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>{(poll as any).viewCount ?? 0}</Text>
          </View>
        </View>
        {totalVotes > 0 && (
          <Text style={[styles.voteCount, { color: theme.colors.textSecondary }]}>
            {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 10,
    borderBottomWidth: 1,
  },
  header: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  userInfo: {
    flex: 1,
    // container only, inner row handles spacing
  },
  nameRowOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 0,
    flexShrink: 1,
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
    fontSize: 16,
    fontWeight: '400',
    marginBottom: 10,
    lineHeight: 20,
  },
  options: {
    gap: 8,
    marginBottom: 8,
  },
  option: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    position: 'relative',
    overflow: 'hidden',
  },
  optionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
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
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  optionBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontSize: 14,
  },
  voteCount: {
    fontSize: 14,
  },
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  replyCount: {
    fontSize: 14,
  },
});

