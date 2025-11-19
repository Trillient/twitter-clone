import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Dimensions,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import PostCard from '../components/PostCard';
import { formatNetWorth, getNetWorthStyle } from '../utils/netWorth';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';

export default function PostDetailScreen() {
  const SHEET_MIN_HEIGHT = Math.floor(Dimensions.get('window').height * 0.33);
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const route = useRoute();
  const navigation = useNavigation();
  const { postId, autoFocusReply } = route.params as { postId: string, autoFocusReply?: boolean };

  const [post, setPost] = useState<Post | null>(null);
  const [replies, setReplies] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replyTarget, setReplyTarget] = useState<Post | null>(null);
  const [replySheetVisible, setReplySheetVisible] = useState(false);
  const replyInputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (autoFocusReply && post) {
      setReplySheetVisible(true);
    }
  }, [autoFocusReply, post]);

  // Convert API reply payload into a nested Post object.
  const mapReplyTree = (replyData: any, parentIdValue: string): Post => ({
    id: replyData.id,
    userId: replyData.userId,
    user: replyData.user,
    content: replyData.content,
    createdAt: new Date(replyData.createdAt),
    likes: replyData.likes,
    likedBy: replyData.likedBy || [],
    replies: (replyData.replies || []).map((child: any) => mapReplyTree(child, replyData.id)),
    replyCount: replyData.replyCount || (replyData.replies ? replyData.replies.length : 0),
    cryptoVerified: replyData.cryptoVerified,
    parentId: replyData.parentId || parentIdValue,
    imageUrl: replyData.imageUrl,
    upvotes: replyData.upvotes || 0,
    downvotes: replyData.downvotes || 0,
    upvotedBy: replyData.upvotedBy || [],
    downvotedBy: replyData.downvotedBy || [],
    averageUpvoteNetWorth: replyData.averageUpvoteNetWorth || 0,
    averageDownvoteNetWorth: replyData.averageDownvoteNetWorth || 0,
    mentionedUsers: replyData.mentionedUsers,
    viewCount: replyData.viewCount,
  });

  useEffect(() => {
    loadPost();
  }, [postId]);

useEffect(() => {
  if (replySheetVisible && replyInputRef.current) {
    replyInputRef.current.focus();
  }
}, [replySheetVisible]);

const openReplySheet = (target?: Post | null) => {
  setReplyTarget(target ?? null);
  setReplySheetVisible(true);
};

const closeReplySheet = () => {
  setReplySheetVisible(false);
  setReplyText('');
};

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
        upvotes: postData.upvotes || 0,
        downvotes: postData.downvotes || 0,
        upvotedBy: postData.upvotedBy || [],
        downvotedBy: postData.downvotedBy || [],
        averageUpvoteNetWorth: postData.averageUpvoteNetWorth || 0,
        averageDownvoteNetWorth: postData.averageDownvoteNetWorth || 0,
      };

      const loadedReplies: Post[] = (postData.replies || []).map((reply: any) => mapReplyTree(reply, postId));

      setPost(mainPost);
      setReplies(loadedReplies);
      setReplyTarget(null);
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
        setReplies((prevReplies) => toggleLikeInReplies(prevReplies, postId, user.id));
      }
    } catch (error) {
      console.error('Error liking post:', error);
      Alert.alert('Error', 'Failed to like post');
    }
  };

  const handleUpvote = async (postId: string) => {
    if (!user) return;

    try {
      await apiClient.upvotePost(postId, user.id);
      await loadPost(); // Reload to get updated vote counts and analytics
    } catch (error) {
      console.error('Error upvoting post:', error);
      Alert.alert('Error', 'Failed to upvote post');
    }
  };

  const handleDownvote = async (postId: string) => {
    if (!user) return;

    try {
      await apiClient.downvotePost(postId, user.id);
      await loadPost(); // Reload to get updated vote counts and analytics
    } catch (error) {
      console.error('Error downvoting post:', error);
      Alert.alert('Error', 'Failed to downvote post');
    }
  };

  // Render nested replies with simple threading (indent + vertical line).
  const renderReplyNodes = (items: Post[], depth: number = 0): JSX.Element[] => {
    const nodes: JSX.Element[] = [];

    items.forEach((reply) => {
      const trimmedReply = { ...reply, replies: [] };
      nodes.push(
        <View
          key={reply.id}
          style={[
            styles.replyItemContainer,
            depth > 0 && { marginLeft: depth * 16 },
            depth > 0 && { borderLeftWidth: 2, borderLeftColor: theme.colors.border, paddingLeft: 12 },
            replyTarget?.id === reply.id && styles.activeReplyItem,
          ]}
        >
          <PostCard
            post={trimmedReply}
            onLike={handleLike}
            onUserPress={handleUserPress}
            onUpvote={handleUpvote}
            onPress={() => openReplySheet(reply)}
          />
        </View>
      );

      if (reply.replies && reply.replies.length > 0) {
        nodes.push(...renderReplyNodes(reply.replies, depth + 1));
      }
    });

    return nodes;
  };

  // Toggle like state within nested replies.
  const toggleLikeInReplies = (items: Post[], targetId: string, userId: string): Post[] => {
    return items.map((reply) => {
      if (reply.id === targetId) {
        const isLiked = reply.likedBy.includes(userId);
        return {
          ...reply,
          likes: isLiked ? reply.likes - 1 : reply.likes + 1,
          likedBy: isLiked
            ? reply.likedBy.filter((id) => id !== userId)
            : [...reply.likedBy, userId],
        };
      }

      if (reply.replies && reply.replies.length > 0) {
        return {
          ...reply,
          replies: toggleLikeInReplies(reply.replies, targetId, userId),
        };
      }

      return reply;
    });
  };

  const handleReply = async () => {
    if (!user || !replyText.trim()) return;

    // Dismiss keyboard immediately
    Keyboard.dismiss();

    try {
      setSendingReply(true);
      const replyId = Date.now().toString();
      await apiClient.createPost({
        id: replyId,
        userId: user.id,
        content: replyText.trim(),
        parentId: replyTarget ? replyTarget.id : postId,
      });

      // Reload replies
      await loadPost();
      setReplyText('');
      setReplyTarget(null);
      closeReplySheet();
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

  // Delete disabled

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
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <TopOverlay height={TOP_INSET} />

      {/* Standardized Header */}
      <View style={[styles.headerContainer, { height: TOP_INSET + 50, paddingTop: TOP_INSET, borderBottomColor: theme.colors.border, backgroundColor: theme.colors.background }]}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerButtonLeft}
          >
            <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: '#00ba7c' }]}>$STACKD</Text>

          {/* Right Spacer or Action */}
          <View style={styles.headerButtonRight} />
        </View>
      </View>

      <View style={styles.contentWrapper}>
        <ScrollView
          ref={scrollRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main Post */}
          <View style={[styles.postContainer, { borderBottomColor: theme.colors.border }]}>
            <View style={styles.header}>
              <View style={styles.userInfo}>
                <View style={styles.nameRowOuter}>
                  <View style={styles.nameRowInner}>
                    <Text style={[styles.displayName, { color: theme.colors.text }]}>
                      {post.user.displayName || post.user.username}
                    </Text>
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
                    const value = Math.floor(post.user.netWorth);
                    let color = theme.colors.text;
                    let bg = theme.colors.surface;
                    let border = theme.colors.border;
                    let fontSize = 18;
                    let fontWeight: any = '700';
                    if (value <= 0) { color = theme.colors.textSecondary; bg = isDark ? '#1f2226' : '#eef1f4'; border = isDark ? '#2f3336' : '#e1e8ed'; }
                    else if (value <= 25000) { color = '#CD7F32'; bg = isDark ? 'rgba(205,127,50,0.15)' : 'rgba(205,127,50,0.12)'; border = 'rgba(205,127,50,0.35)'; }
                    else if (value <= 99999) { color = '#C0C0C0'; bg = isDark ? 'rgba(192,192,192,0.15)' : 'rgba(192,192,192,0.12)'; border = 'rgba(192,192,192,0.35)'; }
                    else if (value <= 999999) { color = '#FFD700'; bg = isDark ? 'rgba(255,215,0,0.15)' : 'rgba(255,215,0,0.12)'; border = 'rgba(255,215,0,0.35)'; fontSize = 20; }
                    else { color = '#E5E4E2'; bg = isDark ? 'rgba(229,228,226,0.18)' : 'rgba(90,90,90,0.08)'; border = isDark ? 'rgba(229,228,226,0.4)' : 'rgba(120,120,120,0.25)'; fontSize = 22; }
                    return (
                      <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, borderWidth: 1, backgroundColor: bg, borderColor: border }}>
                        <Text style={{ color, fontSize, fontWeight }}>{formatNetWorth(post.user.netWorth)}</Text>
                      </View>
                    );
                  })()}
                </View>
              </View>
              {/* Delete disabled */}
            </View>
            <Text style={[styles.content, { color: theme.colors.text }]}>{post.content}</Text>
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleLike(post.id)}
              >
                <Ionicons
                  name={post.likedBy.includes(user?.id || '') ? 'heart' : 'heart-outline'}
                  size={22}
                  color={post.likedBy.includes(user?.id || '') ? '#e0245e' : theme.colors.textSecondary}
                />
                <Text style={[styles.actionText, { color: theme.colors.textSecondary }, post.likedBy.includes(user?.id || '') && { color: '#e0245e' }]}>
                  {post.likes}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => openReplySheet(null)}
              >
                <Ionicons name="chatbubble-outline" size={20} color={theme.colors.textSecondary} />
                <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>
                  {replies.length}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                 style={[styles.actionButton, { marginLeft: 'auto' }]}
                 onPress={handleRepost}
              >
                 <Ionicons name="share-social-outline" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Net Worth Analytics */}
            {((post.upvotes && post.upvotes > 0) || (post.downvotes && post.downvotes > 0)) && (
              <View style={[styles.analyticsContainer, { borderTopColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
                <Text style={[styles.analyticsTitle, { color: theme.colors.text }]}>Voting Analytics</Text>
                <View style={styles.analyticsRow}>
                  {post.upvotes && post.upvotes > 0 && (
                    <View style={styles.analyticsItem}>
                      <View style={styles.analyticsLabel}>
                        <Ionicons name="trending-up" size={16} color="#00ba7c" />
                        <Text style={[styles.analyticsLabelText, { color: theme.colors.textSecondary }]}>
                          Upvoters
                        </Text>
                      </View>
                      <Text style={[styles.analyticsValue, getNetWorthStyle(post.averageUpvoteNetWorth || 0, isDark)]}>
                        Avg: {formatNetWorth(post.averageUpvoteNetWorth || 0)}
                      </Text>
                    </View>
                  )}
                  {post.downvotes && post.downvotes > 0 && (
                    <View style={styles.analyticsItem}>
                      <View style={styles.analyticsLabel}>
                        <Ionicons name="trending-down" size={16} color={theme.colors.error} />
                        <Text style={[styles.analyticsLabelText, { color: theme.colors.textSecondary }]}>
                          Downvoters
                        </Text>
                      </View>
                      <Text style={[styles.analyticsValue, getNetWorthStyle(post.averageDownvoteNetWorth || 0, isDark)]}>
                        Avg: {formatNetWorth(post.averageDownvoteNetWorth || 0)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            )}
          </View>

          {/* Inline reply composer removed - using modal sheet */}

          {/* Replies */}
          {replies.length > 0 && (
            <View style={styles.repliesContainer}>
              <Text style={[styles.repliesTitle, { color: theme.colors.text }]}>Replies</Text>
              {renderReplyNodes(replies)}
            </View>
          )}
        </ScrollView>
      </View>

      {/* Reply Modal Sheet */}
      {user && (
        <Modal visible={replySheetVisible} transparent animationType="slide" onRequestClose={closeReplySheet}>
          <View style={styles.sheetBackdrop}>
            <View style={[styles.sheetCard, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border, minHeight: SHEET_MIN_HEIGHT }]}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
                  Replying to @{(replyTarget?.user?.username) || post.user.username}
                </Text>
                <TouchableOpacity onPress={closeReplySheet}>
                  <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <View style={styles.replyInputRow}>
                <View style={styles.replyInputWrapper}>
                  <TextInput
                    ref={replyInputRef}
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
          </View>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
    paddingTop: TOP_INSET + 50,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 140,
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
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  nameRowOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    width: '100%',
  },
  nameRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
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
  postImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 12,
  },
  analyticsContainer: {
    marginTop: 16,
    padding: 16,
    borderTopWidth: 1,
    borderRadius: 8,
  },
  analyticsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  analyticsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 16,
  },
  analyticsItem: {
    flex: 1,
    alignItems: 'center',
  },
  analyticsLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  analyticsLabelText: {
    fontSize: 14,
    fontWeight: '500',
  },
  analyticsValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  replyComposer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
  },
  replyingToRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  replyingToText: {
    fontSize: 13,
    fontWeight: '500',
  },
  replyItemContainer: {
    marginBottom: 12,
  },
  activeReplyItem: {
    borderLeftWidth: 2,
    borderLeftColor: '#00ba7c',
    paddingLeft: 12,
    backgroundColor: 'rgba(0, 186, 124, 0.05)',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    padding: 16,
    minHeight: 0, // placeholder, will be overridden inline where used
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    borderBottomWidth: 1,
    justifyContent: 'center',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 50,
    paddingHorizontal: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  headerButtonLeft: {
    width: 40,
    alignItems: 'flex-start',
  },
  headerButtonRight: {
    width: 40,
    alignItems: 'flex-end',
  },
});

