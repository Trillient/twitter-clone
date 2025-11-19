import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  ScrollView,
  Animated,
} from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { Post } from '../types';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { formatNetWorth, getNetWorthStyle } from '../utils/netWorth';
import Avatar from './Avatar';

interface PostCardProps {
  post: Post;
  onLike?: (postId: string) => void;
  onPress?: (postId: string) => void;
  onUserPress?: (userId: string) => void;
  onRepost?: (postId: string) => void;
  onDelete?: (postId: string) => void;
  onUpvote?: (postId: string) => void;
  onDownvote?: (postId: string) => void;
  onReply?: (postId: string) => void;
  isReposted?: boolean;
}

export default function PostCard({ post, onLike: _onLike, onPress, onUserPress, onRepost, onDelete, onUpvote, onDownvote, onReply, isReposted }: PostCardProps) {
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const isLiked = user ? post.likedBy.includes(user.id) : false;
  const isUpvoted = user && post.upvotedBy ? post.upvotedBy.includes(user.id) : false;
  const isDownvoted = user && post.downvotedBy ? post.downvotedBy.includes(user.id) : false;
  const netWorthStyle = getNetWorthStyle(post.user.netWorth, isDark);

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
      color = '#CD7F32'; // bronze
      bg = isDark ? 'rgba(205,127,50,0.15)' : 'rgba(205,127,50,0.12)';
      border = 'rgba(205,127,50,0.35)';
    } else if (value <= 99999) {
      color = '#C0C0C0'; // silver
      bg = isDark ? 'rgba(192,192,192,0.15)' : 'rgba(192,192,192,0.12)';
      border = 'rgba(192,192,192,0.35)';
    } else if (value <= 999999) {
      color = '#FFD700'; // gold
      bg = isDark ? 'rgba(255,215,0,0.15)' : 'rgba(255,215,0,0.12)';
      border = 'rgba(255,215,0,0.35)';
      fontSize = 17;
    } else {
      color = '#E5E4E2'; // platinum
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
  const repostedByCurrentUser = isReposted ?? false;
  const isOwnPost = user && post.userId === user.id;
  const likeScale = useRef(new Animated.Value(1)).current;
  const upvoteScale = useRef(new Animated.Value(1)).current;
  const downvoteScale = useRef(new Animated.Value(1)).current;
  const cardRef = useRef<View>(null);

  const handleLikePress = () => {
    if (!_onLike) return;
    Animated.sequence([
      Animated.timing(likeScale, {
        toValue: 1.3,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(likeScale, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    _onLike(post.id);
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

  // Animate and forward the upvote action.
  const handleUpvotePress = () => {
    if (!onUpvote) return;
    // Trigger bounce animation
    Animated.sequence([
      Animated.timing(upvoteScale, {
        toValue: 1.3,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(upvoteScale, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    onUpvote(post.id);
  };

  // Animate and forward the downvote action.
  const handleDownvotePress = () => {
    if (!onDownvote) return;
    // Trigger bounce animation
    Animated.sequence([
      Animated.timing(downvoteScale, {
        toValue: 1.3,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(downvoteScale, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    onDownvote(post.id);
  };

  const handleShare = async (event?: any) => {
    // Stop event propagation to prevent clicking through to the post
    if (event && event.stopPropagation) {
      event.stopPropagation();
    }
    try {
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      } as any);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { dialogTitle: 'Share post' } as any);
      } else {
        await Share.share({ url: uri, message: `@${post.user.username}` });
      }
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        { borderBottomColor: theme.colors.border },
        repostedByCurrentUser && { backgroundColor: theme.colors.surface, opacity: 0.95 }
      ]}
      onPress={() => onPress?.(post.id)}
      activeOpacity={0.7}
      disabled={!onPress}
      ref={cardRef}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => onUserPress?.(post.user.id)} style={styles.avatarContainer}>
          <Avatar user={post.user} size={20} />
        </TouchableOpacity>
        <View style={styles.userInfo}>
          <View style={styles.nameRowOuter}>
            <View style={styles.nameRowInner}>
              <TouchableOpacity
                onPress={() => onUserPress?.(post.user.id)}
                style={{ flexDirection: 'row', alignItems: 'center' }}
              >
                <Text style={[styles.displayName, { color: theme.colors.text }]}>
                  {post.user.displayName || post.user.username}
                </Text>
              </TouchableOpacity>
              {post.cryptoVerified && (
                <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                  <Text style={styles.verifiedText}>₿</Text>
                </View>
              )}
              <Text style={[styles.time, { color: theme.colors.textSecondary }]}>
                · {formatTime(post.createdAt)}
              </Text>
            </View>
            {(() => {
              const badge = getNetWorthBadgeStyles(post.user.netWorth);
              return (
                <View style={badge.container}>
                  <Text style={badge.text}>{formatNetWorth(post.user.netWorth)}</Text>
                </View>
              );
            })()}
          </View>
        </View>
        {/* Delete disabled */}
      </View>
      {/* Don't show repost header on feed - only highlight the post */}
      <Text style={[styles.content, { color: theme.colors.text }]} numberOfLines={5}>{post.content}</Text>

      {/* Render Image if available */}
      {post.imageUrl && (
        <TouchableOpacity onPress={() => onPress?.(post.id)} activeOpacity={0.9}>
          {/* Use a simple Image component with style */}
          <Animated.Image
            source={{ uri: post.imageUrl }}
            style={styles.postImage}
            resizeMode="cover"
          />
        </TouchableOpacity>
      )}

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleLikePress}
        >
          <Animated.View style={{ transform: [{ scale: likeScale }] }}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={22}
              color={isLiked ? '#e0245e' : theme.colors.textSecondary}
            />
          </Animated.View>
          <Text style={[styles.actionText, { color: theme.colors.textSecondary }, isLiked && { color: '#e0245e' }]}>
            {post.likes}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onReply ? onReply(post.id) : onPress?.(post.id)}
        >
          <Ionicons name="chatbubble-outline" size={20} color={theme.colors.textSecondary} />
          <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>
             {post.replyCount || 0}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
        >
          <Ionicons name="share-outline" size={20} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      </View>
      {post.replies.length > 0 && (
        <View style={[styles.replies, { borderLeftColor: theme.colors.border }]}>
          {post.replies.slice(0, 2).map((reply) => (
            <View key={reply.id} style={styles.reply}>
              <Text style={[styles.replyUsername, { color: theme.colors.textSecondary }]}>@{reply.user.username}</Text>
              <Text style={[styles.replyContent, { color: theme.colors.text }]}>{reply.content}</Text>
            </View>
          ))}
        </View>
      )}
    </TouchableOpacity>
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
    alignItems: 'flex-start',
  },
  avatarContainer: {
    marginRight: 12,
  },
  deleteButton: {
    padding: 4,
    marginLeft: 'auto',
  },
  userInfo: {
    flex: 1,
  },
  nameRowOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  nameRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  displayName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 4,
  },
  username: {
    fontSize: 14,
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
  time: {
    fontSize: 14,
  },
  netWorth: {
    fontSize: 14,
    fontWeight: '600',
  },
  content: {
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 24,
    alignItems: 'center',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shareButton: {
    marginLeft: 'auto',
  },
  actionText: {
    fontSize: 14,
  },
  replies: {
    marginTop: 12,
    paddingLeft: 16,
    borderLeftWidth: 2,
  },
  reply: {
    marginBottom: 8,
  },
  replyUsername: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  replyContent: {
    fontSize: 14,
  },
  repostHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  repostText: {
    fontSize: 12,
  },
  postImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 12,
    backgroundColor: 'rgba(0,0,0,0.05)', // Placeholder color while loading
  },
});
