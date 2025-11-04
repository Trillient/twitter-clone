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
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import PostCard from '../components/PostCard';

export default function PostDetailScreen() {
  const { theme } = useTheme();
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
            <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.avatarText}>
                {post.user.displayName.charAt(0).toUpperCase()}
              </Text>
            </View>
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
              <Text style={[styles.netWorth, { color: '#00ba7c' }]}>
                ${post.user.netWorth >= 1000000 
                  ? `${(post.user.netWorth / 1000000).toFixed(2)}M`
                  : post.user.netWorth >= 1000
                  ? `${(post.user.netWorth / 1000).toFixed(2)}K`
                  : post.user.netWorth.toFixed(2)}
              </Text>
            </View>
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
          <View style={[styles.replyInputContainer, { borderBottomColor: theme.colors.border }]}>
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
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.replyButtonText}>Reply</Text>
              )}
            </TouchableOpacity>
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
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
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
    padding: 16,
    borderBottomWidth: 1,
  },
  replyInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 80,
    marginBottom: 12,
  },
  replyButton: {
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignSelf: 'flex-end',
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

