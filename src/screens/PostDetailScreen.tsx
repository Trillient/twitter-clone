import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import PostCard from '../components/PostCard';
import { formatNetWorth, getNetWorthStyle } from '../utils/netWorth';

export default function PostDetailScreen() {
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const route = useRoute();
  const navigation = useNavigation();
  const { postId } = route.params as { postId: string };

  const [post, setPost] = useState<Post | null>(null);
  const [replies, setReplies] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    loadPost();
  }, [postId]);

  const loadPost = async () => {
    try {
      setLoading(true);
      const postData = await apiClient.getPostFull(postId);
      
      const mainPost: Post = {
        id: postData.id,
        userId: postData.userId,
        user: postData.user,
        content: postData.content,
        createdAt: new Date(postData.createdAt),
        likes: postData.likes,
        likedBy: postData.likedBy || [],
        replies: [],
        replyCount: postData.replyCount || 0,
        cryptoVerified: postData.cryptoVerified,
      };

      const loadedReplies: Post[] = (postData.replies || []).map((r: any) => ({
        id: r.id,
        userId: r.userId,
        user: r.user,
        content: r.content,
        createdAt: new Date(r.createdAt),
        likes: r.likes,
        likedBy: r.likedBy || [],
        replies: [],
        replyCount: 0,
        cryptoVerified: r.cryptoVerified,
        parentId: postId,
      }));

      setPost(mainPost);
      setReplies(loadedReplies);
    } catch (error) {
      console.error('Error loading post:', error);
      Alert.alert('Error', 'Failed to load post');
    } finally {
      setLoading(false);
    }
  };

  const handleUserPress = (userId: string) => {
    navigation.navigate('UserProfile' as never, { userId } as never);
  };

  const handleLike = async (postId: string) => {
    if (!user) return;
    
    try {
      await apiClient.likePost(postId, user.id);
      // Update main post if it's the one being liked
      if (post && post.id === postId) {
        const isLiked = post.likedBy.includes(user.id);
        setPost({
          ...post,
          likes: isLiked ? post.likes - 1 : post.likes + 1,
          likedBy: isLiked
            ? post.likedBy.filter((id) => id !== user.id)
            : [...post.likedBy, user.id],
        });
      } else {
        // Update reply
        setReplies((prevReplies) =>
          prevReplies.map((reply) => {
            if (reply.id === postId) {
              const isLiked = reply.likedBy.includes(user.id);
              return {
                ...reply,
                likes: isLiked ? reply.likes - 1 : reply.likes + 1,
                likedBy: isLiked
                  ? reply.likedBy.filter((id) => id !== user.id)
                  : [...reply.likedBy, user.id],
              };
            }
            return reply;
          })
        );
      }
    } catch (error) {
      console.error('Error liking post:', error);
      Alert.alert('Error', 'Failed to like post');
    }
  };

  const handleReply = async () => {
    if (!user || !replyText.trim()) return;

    try {
      setSendingReply(true);
      const replyId = Date.now().toString();
      await apiClient.createPost({
        id: replyId,
        userId: user.id,
        content: replyText.trim(),
        parentId: postId,
      });

      // Reload replies
      await loadPost();
      setReplyText('');
    } catch (error) {
      console.error('Error replying:', error);
      Alert.alert('Error', 'Failed to post reply');
    } finally {
      setSendingReply(false);
    }
  };

  const handleRepost = async () => {
    if (!user) return;

    Alert.alert(
      'Repost',
      'Are you sure you want to repost this?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Repost',
          onPress: async () => {
            try {
              await apiClient.repostPost(postId, user.id);
              Alert.alert('Success', 'Post reposted!');
            } catch (error) {
              console.error('Error reposting:', error);
              Alert.alert('Error', 'Failed to repost');
            }
          },
        },
      ]
    );
  };

  const handleDelete = async (postIdToDelete: string) => {
    if (!user) return;

    Alert.alert(
      'Delete Post',
      'Are you sure you want to delete this post? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.deletePost(postIdToDelete, user.id);
              // If deleting the main post, navigate back
              if (postIdToDelete === postId) {
                navigation.goBack();
              } else {
                // If deleting a reply, reload the post
                await loadPost();
              }
            } catch (error: any) {
              console.error('Error deleting post:', error);
              Alert.alert('Error', error.message || 'Failed to delete post');
            }
          },
        },
      ]
    );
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

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!post) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.text }]}>Post not found</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Main Post */}
        <View style={[styles.postContainer, { borderBottomColor: theme.colors.border }]}>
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
                <Text style={[styles.displayName, { color: theme.colors.text }]}>
                  {post.user.displayName}
                </Text>
                {post.cryptoVerified && (
                  <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                    <Text style={styles.verifiedText}>₿</Text>
                  </View>
                )}
                <Text style={[styles.username, { color: theme.colors.textSecondary }]}>
                  @{post.user.username}
                </Text>
                <Text style={[styles.time, { color: theme.colors.textSecondary }]}>
                  · {formatTime(post.createdAt)}
                </Text>
              </View>
              <Text style={[styles.netWorth, getNetWorthStyle(post.user.netWorth, isDark)]}>
                {formatNetWorth(post.user.netWorth)}
              </Text>
            </View>
            {user && post.userId === user.id && (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => handleDelete(post.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="trash-outline" size={18} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
          <Text style={[styles.content, { color: theme.colors.text }]}>{post.content}</Text>
          
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleLike(post.id)}
            >
              <Ionicons
                name={post.likedBy.includes(user?.id || '') ? 'heart' : 'heart-outline'}
                size={20}
                color={post.likedBy.includes(user?.id || '') ? theme.colors.error : theme.colors.textSecondary}
              />
              <Text style={[
                styles.actionText,
                { color: theme.colors.textSecondary },
                post.likedBy.includes(user?.id || '') && { color: theme.colors.error }
              ]}>
                {post.likes}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="chatbubble-outline" size={20} color={theme.colors.textSecondary} />
              <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>
                {replies.length}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={handleRepost}>
              <Ionicons name="repeat-outline" size={20} color={theme.colors.textSecondary} />
              <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>Repost</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Reply Input */}
        {user && (
          <View style={[styles.replyInputContainer, { borderTopColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
            <View style={styles.replyInputRow}>
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.replyAvatar} />
              ) : (
                <View style={[styles.replyAvatar, { backgroundColor: '#888' }]}>
                  <Ionicons name="person" size={16} color="#fff" />
                </View>
              )}
              <View style={styles.replyInputWrapper}>
                <TextInput
                  style={[styles.replyInput, {
                    borderColor: theme.colors.inputBorder,
                    backgroundColor: theme.colors.inputBackground,
                    color: theme.colors.text
                  }]}
                  placeholder="Write a reply..."
                  multiline
                  value={replyText}
                  onChangeText={setReplyText}
                  placeholderTextColor={theme.colors.placeholder}
                />
                <TouchableOpacity
                  onPress={handleReply}
                  style={[
                    styles.replyButton,
                    { backgroundColor: theme.colors.primary },
                    (!replyText.trim() || sendingReply) && { opacity: 0.5 }
                  ]}
                  disabled={!replyText.trim() || sendingReply}
                >
                  {sendingReply ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Ionicons name="send" size={18} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Replies */}
        <View style={styles.repliesContainer}>
          <Text style={[styles.repliesTitle, { color: theme.colors.text }]}>
            {replies.length} {replies.length === 1 ? 'Reply' : 'Replies'}
          </Text>
          {replies.map((reply) => (
            <PostCard
              key={reply.id}
              post={reply}
              onLike={handleLike}
              onUserPress={handleUserPress}
              onDelete={handleDelete}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  postContainer: {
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
  replyInputContainer: {
    padding: 12,
    borderTopWidth: 1,
    paddingBottom: 16,
  },
  replyInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  replyAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  replyInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  replyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  replyButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  replyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  repliesContainer: {
    padding: 16,
  },
  repliesTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
  },
});

