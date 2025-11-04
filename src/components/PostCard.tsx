import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Post } from '../types';
import { Ionicons } from '@expo/vector-icons';

interface PostCardProps {
  post: Post;
  onLike: (postId: string) => void;
}

export default function PostCard({ post, onLike }: PostCardProps) {
  const isLiked = post.likedBy.includes('current'); // Simplified for demo - using current user ID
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
            {post.user.displayName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.displayName}>{post.user.displayName}</Text>
            {post.cryptoVerified && (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedText}>₿</Text>
              </View>
            )}
            <Text style={styles.username}>@{post.user.username}</Text>
            <Text style={styles.time}>· {formatTime(post.createdAt)}</Text>
          </View>
          <Text style={styles.netWorth}>{formatNetWorth(post.user.netWorth)}</Text>
        </View>
      </View>
      <Text style={styles.content}>{post.content}</Text>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onLike(post.id)}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={20}
            color={isLiked ? '#e0245e' : '#666'}
          />
          <Text style={[styles.actionText, isLiked && styles.actionTextLiked]}>
            {post.likes}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="chatbubble-outline" size={20} color="#666" />
          <Text style={styles.actionText}>{post.replies.length}</Text>
        </TouchableOpacity>
      </View>
      {post.replies.length > 0 && (
        <View style={styles.replies}>
          {post.replies.slice(0, 2).map((reply) => (
            <View key={reply.id} style={styles.reply}>
              <Text style={styles.replyUsername}>@{reply.user.username}</Text>
              <Text style={styles.replyContent}>{reply.content}</Text>
            </View>
          ))}
        </View>
      )}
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
  content: {
    fontSize: 16,
    color: '#000',
    lineHeight: 24,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 24,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontSize: 14,
    color: '#666',
  },
  actionTextLiked: {
    color: '#e0245e',
  },
  replies: {
    marginTop: 12,
    paddingLeft: 60,
    borderLeftWidth: 2,
    borderLeftColor: '#e1e8ed',
  },
  reply: {
    marginBottom: 8,
  },
  replyUsername: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 2,
  },
  replyContent: {
    fontSize: 14,
    color: '#000',
  },
});

