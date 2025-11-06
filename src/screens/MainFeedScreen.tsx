import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import PostCard from '../components/PostCard';
import PollCard from '../components/PollCard';
import ProfileSidesheet from '../components/ProfileSidesheet';
import { Post, Poll } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useProfileSheet } from '../contexts/ProfileSheetContext';
import { apiClient } from '../utils/api';
import { TOP_INSET } from '../constants/layout'; // Keep TOP_INSET for FlatList padding
import eventBus from '../utils/eventBus';

type FeedItem = (Post & { type: 'post' }) | (Poll & { type: 'poll' });
type SortBy = 'new' | 'old' | 'popular';

export default function MainFeedScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const flatListRef = React.useRef<FlatList>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [sortBy, setSortBy] = useState<SortBy>('new');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const { showProfileSheet, setShowProfileSheet } = useProfileSheet();

  useEffect(() => {
    loadFeed();
  }, []);

  // Listen for newly created posts to prepend instantly
  useEffect(() => {
    const unsubscribe = eventBus.on<Post>('post:created', (created) => {
      setPosts((prev) => [created, ...prev]);
    });
    return unsubscribe;
  }, []);

  // Listen for new polls and prepend
  useEffect(() => {
    const unsubscribe = eventBus.on<Poll>('poll:created', (created) => {
      setPolls((prev) => [created, ...prev]);
    });
    return unsubscribe;
  }, []);

  // Refresh posts when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadFeed();
    }, [])
  );

  // Listen for scroll-to-top events
  useEffect(() => {
    const unsubscribe = eventBus.on('feed:scroll-to-top', () => {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    });
    return unsubscribe;
  }, []);

  // Update feed items when filter/sort changes
  useEffect(() => {
    combineFeed();
  }, [posts, polls, sortBy, user]);

  const loadFeed = async () => {
    try {
      setLoading(true);
      // Load posts and polls in parallel
      const [fetchedPosts, fetchedPolls] = await Promise.all([
        apiClient.getPosts(),
        apiClient.getPolls(),
      ]);

      // Transform API response to Post format
      const transformedPosts: Post[] = fetchedPosts.map((p: any) => {
        if (p.imageUrl) {
          console.log('Post with image:', p.id, 'imageUrl:', p.imageUrl);
        }
        return {
          id: p.id,
          userId: p.userId,
          user: p.user,
          content: p.content,
          createdAt: new Date(p.createdAt),
          likes: p.likes,
          likedBy: p.likedBy || [],
          replies: [],
          replyCount: p.replyCount || 0,
          cryptoVerified: p.cryptoVerified,
          imageUrl: p.imageUrl || null,
          repostedBy: p.repostedBy,
          repostedByUsers: p.repostedByUsers,
          repostCount: p.repostCount || 0,
          originalPostId: p.originalPostId,
          mentionedUsers: p.mentionedUsers,
          upvotes: p.upvotes || 0,
          downvotes: p.downvotes || 0,
          upvotedBy: p.upvotedBy || [],
          downvotedBy: p.downvotedBy || [],
          averageUpvoteNetWorth: p.averageUpvoteNetWorth || 0,
          averageDownvoteNetWorth: p.averageDownvoteNetWorth || 0,
        };
      });

      // Transform API response to Poll format
      const transformedPolls: Poll[] = fetchedPolls.map((p: any) => ({
        id: p.id,
        userId: p.userId,
        user: p.user,
        question: p.question,
        options: p.options.map((opt: any) => ({
          id: opt.id,
          text: opt.text,
          votes: opt.votes,
          voters: opt.voters || [],
          averageNetWorth: opt.averageNetWorth || 0,
        })),
        createdAt: new Date(p.createdAt),
        expiresAt: p.expiresAt ? new Date(p.expiresAt) : undefined,
      }));

      setPosts(transformedPosts);
      setPolls(transformedPolls);
    } catch (error) {
      console.error('Error loading feed:', error);
      Alert.alert('Error', 'Failed to load feed');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const combineFeed = () => {
    const postsWithType: FeedItem[] = posts.map(p => ({ ...p, type: 'post' as const }));
    const pollsWithType: FeedItem[] = polls.map(p => ({ ...p, type: 'poll' as const }));

    let combined: FeedItem[];
    combined = [...postsWithType, ...pollsWithType];

    const filtered = combined.filter((item) => {
      if (item.type !== 'post') {
        return true;
      }
      const downvotes = item.downvotes ?? 0;
      const isOwner = user ? item.userId === user.id : false;
      if (downvotes >= 3 && !isOwner) {
        return false;
      }
      return true;
    });

    // Sort
    switch (sortBy) {
      case 'new':
        filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        break;
      case 'old':
        filtered.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        break;
      case 'popular':
        const score = (item: FeedItem) => {
          if (item.type === 'poll') {
            const totalVotes = item.options.reduce((sum, opt) => sum + opt.votes, 0);
            return (item.upvotes ?? 0) - (item.downvotes ?? 0) + totalVotes;
          }
          return (item.likes ?? 0) + (item.upvotes ?? 0) - (item.downvotes ?? 0) + (item.replyCount ?? 0);
        };
        filtered.sort((a, b) => score(b) - score(a));
        break;
    }
    setFeedItems(filtered);
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    loadFeed();
  }, []);

  const handleLike = async (postId: string) => {
    if (!user) return;

    try {
      await apiClient.likePost(postId, user.id);
      // Optimistically update UI
      setPosts((prevPosts) =>
        prevPosts.map((post) => {
          if (post.id === postId) {
            const isLiked = post.likedBy.includes(user.id);
            return {
              ...post,
              likes: isLiked ? post.likes - 1 : post.likes + 1,
              likedBy: isLiked
                ? post.likedBy.filter((id) => id !== user.id)
                : [...post.likedBy, user.id],
            };
          }
          return post;
        })
      );
    } catch (error) {
      console.error('Error liking post:', error);
      Alert.alert('Error', 'Failed to like post');
    }
  };

  // Sync vote stats locally after a vote action.
  const updatePostVotes = (postId: string, stats: any) => {
    setPosts((prevPosts) =>
      prevPosts.map((post) => {
        if (post.id !== postId) {
          return post;
        }
        return {
          ...post,
          upvotes: stats?.upvotes ?? 0,
          downvotes: stats?.downvotes ?? 0,
          upvotedBy: stats?.upvotedBy ?? [],
          downvotedBy: stats?.downvotedBy ?? [],
          averageUpvoteNetWorth: stats?.averageUpvoteNetWorth || 0,
          averageDownvoteNetWorth: stats?.averageDownvoteNetWorth || 0,
        };
      })
    );
  };

  // Toggle an upvote on a post in the feed.
  const handleUpvote = async (postId: string) => {
    if (!user) return;

    try {
      const response = await apiClient.upvotePost(postId, user.id);
      updatePostVotes(postId, response?.stats);
    } catch (error) {
      console.error('Error upvoting post:', error);
      Alert.alert('Error', 'Failed to upvote post');
    }
  };

  // Toggle a downvote on a post in the feed.
  const handleDownvote = async (postId: string) => {
    if (!user) return;

    try {
      const response = await apiClient.downvotePost(postId, user.id);
      updatePostVotes(postId, response?.stats);
    } catch (error) {
      console.error('Error downvoting post:', error);
      Alert.alert('Error', 'Failed to downvote post');
    }
  };


  const handlePostPress = (postId: string) => {
    navigation.navigate('PostDetail' as never, { postId } as never);
  };

  const handleUserPress = (userId: string) => {
    navigation.navigate('UserProfile' as never, { userId } as never);
  };

  const handleRepost = async (postId: string) => {
    if (!user) return;

    try {
      const result = await apiClient.repostPost(postId, user.id);
      // Update UI optimistically - toggle repost state
      setPosts((prevPosts) =>
        prevPosts.map((post) => {
          if (post.id === postId) {
            const isReposted = result.reposted;
            return {
              ...post,
              repostCount: isReposted
                ? (post.repostCount || 0) + 1
                : Math.max(0, (post.repostCount || 0) - 1),
              repostedBy: isReposted ? {
                id: user.id,
                username: user.username,
                displayName: user.displayName,
              } : undefined,
              repostedByUsers: isReposted
                ? [...(post.repostedByUsers || []), { id: user.id, username: user.username, displayName: user.displayName }]
                : (post.repostedByUsers || []).filter((r: any) => r.id !== user.id),
            };
          }
          return post;
        })
      );
    } catch (error) {
      console.error('Error reposting:', error);
      Alert.alert('Error', 'Failed to repost');
    }
  };

  // Delete disabled

  const handleVote = async (pollId: string, optionId: string) => {
    if (!user) return;

    try {
      await apiClient.votePoll(pollId, optionId, user.id);
      // Reload feed to get updated vote counts
      loadFeed();
    } catch (error) {
      console.error('Error voting on poll:', error);
      Alert.alert('Error', 'Failed to vote on poll');
    }
  };

  const updatePollVotes = (pollId: string, stats: any) => {
    setPolls((prevPolls) =>
      prevPolls.map((poll) => {
        if (poll.id !== pollId) return poll;
        return {
          ...poll,
          upvotes: stats?.upvotes ?? 0,
          downvotes: stats?.downvotes ?? 0,
          upvotedBy: stats?.upvotedBy ?? [],
          downvotedBy: stats?.downvotedBy ?? [],
          averageUpvoteNetWorth: stats?.averageUpvoteNetWorth || 0,
          averageDownvoteNetWorth: stats?.averageDownvoteNetWorth || 0,
        } as any;
      })
    );
  };

  const handlePollUpvote = async (pollId: string) => {
    if (!user) return;
    try {
      const response = await apiClient.upvotePoll(pollId, user.id);
      updatePollVotes(pollId, response?.stats);
    } catch (error) {
      console.error('Error upvoting poll:', error);
      Alert.alert('Error', 'Failed to upvote poll');
    }
  };

  const handlePollDownvote = async (pollId: string) => {
    if (!user) return;
    try {
      const response = await apiClient.downvotePoll(pollId, user.id);
      updatePollVotes(pollId, response?.stats);
    } catch (error) {
      console.error('Error downvoting poll:', error);
      Alert.alert('Error', 'Failed to downvote poll');
    }
  };

  const renderFeedItem = ({ item }: { item: FeedItem }) => {
    if (item.type === 'post') {
      const isReposted = user ? (item.repostedByUsers?.some((r: any) => r.id === user.id) || item.repostedBy?.id === user.id) : false;
      return (
        <PostCard
          post={item}
          onLike={handleLike}
          onPress={handlePostPress}
          onUserPress={handleUserPress}
          onRepost={handleRepost}
          onUpvote={handleUpvote}
          onDownvote={handleDownvote}
          isReposted={isReposted}
        />
      );
    } else {
      // It's a poll
      return (
        <PollCard
          poll={item}
          onVote={handleVote}
          onPress={handlePostPress}
          onUserPress={handleUserPress}
          onUpvote={handlePollUpvote}
          onDownvote={handlePollDownvote}
        />
      );
    }
  };

  const handleNavigate = (screen: string) => {
    navigation.navigate(screen as never);
  };

  const toggleSort = (sort: SortBy) => {
    setSortBy(sort);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        ref={flatListRef}
        data={feedItems}
        renderItem={renderFeedItem}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View style={styles.feedHeader}>
            <Text style={[styles.dollarSigns, { color: '#00ba7c' }]}>$STACKD</Text>
            <TouchableOpacity
              style={[styles.sortButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              onPress={() => toggleSort(sortBy === 'new' ? 'popular' : 'new')}
              activeOpacity={0.85}
            >
              <Ionicons name={sortBy === 'new' ? 'time-outline' : 'trending-up-outline'} size={14} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 110, paddingTop: TOP_INSET }}
        contentInsetAdjustmentBehavior="never"
      />

      <Modal
        visible={showProfileSheet}
        transparent
        animationType="fade"
        onRequestClose={() => setShowProfileSheet(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowProfileSheet(false)}>
          <ProfileSidesheet onClose={() => setShowProfileSheet(false)} />
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', // Changed to center
    alignItems: 'center',   // Changed to center
    // Removed paddingTop and paddingRight
  },
  modalContent: {
    borderRadius: 12,
    borderWidth: 1,
    width: 220,
    padding: 16, // Adjusted padding
  },
  modalOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8, // Added border radius to options
    marginBottom: 8, // Spacing between options
  },
  modalText: {
    fontSize: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  modalSeparator: {
    height: 1,
    width: '100%',
    marginVertical: 10,
  },
});

const newStyles = StyleSheet.create({
  feedHeader: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: TOP_INSET - 40,
    position: 'relative',
  },
  dollarSigns: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  sortButton: {
    position: 'absolute',
    top: TOP_INSET - 44,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
});

Object.assign(styles, newStyles);

