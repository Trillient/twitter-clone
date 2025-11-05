import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Share,
} from 'react-native';
import { Post } from '../types';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { formatNetWorth, getNetWorthStyle } from '../utils/netWorth';

interface PostCardProps {
  post: Post;
  onLike: (postId: string) => void;
  onPress?: (postId: string) => void;
  onUserPress?: (userId: string) => void;
  onRepost?: (postId: string) => void;
  onDelete?: (postId: string) => void;
  isReposted?: boolean;
}

export default function PostCard({ post, onLike, onPress, onUserPress, onRepost, onDelete, isReposted }: PostCardProps) {
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const isLiked = user ? post.likedBy.includes(user.id) : false;
  const netWorthStyle = getNetWorthStyle(post.user.netWorth, isDark);
  const repostedByCurrentUser = isReposted ?? false;
  const isOwnPost = user && post.userId === user.id;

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

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${post.user.displayName}: ${post.content}`,
      });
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
    >
      <View style={styles.header}>
        {post.user.avatar ? (
          <Image source={{ uri: post.user.avatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: '#888' }]}>
            <Ionicons name="person" size={20} color="#fff" />
          </View>
        )}
        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <TouchableOpacity onPress={() => onUserPress?.(post.user.id)}>
              <Text style={[styles.displayName, { color: theme.colors.text }]}>{post.user.displayName}</Text>
            </TouchableOpacity>
            {post.cryptoVerified && (
              <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                <Text style={styles.verifiedText}>₿</Text>
              </View>
            )}
            <TouchableOpacity onPress={() => onUserPress?.(post.user.id)}>
              <Text style={[styles.username, { color: theme.colors.textSecondary }]}>@{post.user.username}</Text>
            </TouchableOpacity>
            <Text style={[styles.time, { color: theme.colors.textSecondary }]}>· {formatTime(post.createdAt)}</Text>
          </View>
          <Text style={[styles.netWorth, netWorthStyle]}>{formatNetWorth(post.user.netWorth)}</Text>
        </View>
        {isOwnPost && onDelete && (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => onDelete(post.id)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="trash-outline" size={18} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
      {/* Don't show repost header on feed - only highlight the post */}
      <Text style={[styles.content, { color: theme.colors.text }]}>{post.content}</Text>
      {post.imageUrl && (
        <Image
          source={{ uri: post.imageUrl }}
          style={styles.postImage}
          resizeMode="cover"
          onError={(error) => {
            console.error('Error loading post image:', error.nativeEvent.error, 'URL:', post.imageUrl);
          }}
          onLoad={() => {
            console.log('Post image loaded successfully:', post.imageUrl);
          }}
        />
      )}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onLike(post.id)}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={20}
            color={isLiked ? theme.colors.error : theme.colors.textSecondary}
          />
          <Text style={[styles.actionText, { color: theme.colors.textSecondary }, isLiked && { color: theme.colors.error }]}>
            {post.likes}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onPress?.(post.id)}
        >
          <Ionicons name="chatbubble-outline" size={20} color={theme.colors.textSecondary} />
          <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>{post.replyCount ?? post.replies.length}</Text>
        </TouchableOpacity>
        {onRepost && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => onRepost(post.id)}
          >
            <Ionicons
              name={repostedByCurrentUser ? "repeat" : "repeat-outline"}
              size={20}
              color={repostedByCurrentUser ? theme.colors.primary : theme.colors.textSecondary}
            />
            <Text style={[
              styles.actionText,
              { color: repostedByCurrentUser ? theme.colors.primary : theme.colors.textSecondary }
            ]}>
              {post.repostCount || 0}
            </Text>
          </TouchableOpacity>
        )}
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
  deleteButton: {
    padding: 4,
    marginLeft: 'auto',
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
    paddingLeft: 60,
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
  },
});


