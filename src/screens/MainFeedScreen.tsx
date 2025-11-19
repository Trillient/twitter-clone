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
import { TOP_INSET } from '../constants/layout';
import eventBus from '../utils/eventBus';

type FeedItem = (Post & { type: 'post' }) | (Poll & { type: 'poll' });
type SortBy = 'new' | 'old' | 'top_all' | 'top_week' | 'top_month' | 'netWorth';
type FilterBy = 'all' | 'verified' | 'polls' | 'wealth';

export default function MainFeedScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const flatListRef = React.useRef<FlatList>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);

  // Feed State
  const [sortBy, setSortBy] = useState<SortBy>('new');
  const [filterBy, setFilterBy] = useState<FilterBy>('all');
  const [showSortMenu, setShowSortMenu] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const { showProfileSheet, setShowProfileSheet } = useProfileSheet();

  useEffect(() => {
    loadFeed();
  }, []);

  // Listen for newly created posts
  useEffect(() => {
    const unsubscribe = eventBus.on<Post>('post:created', (created) => {
      setPosts((prev) => [created, ...prev]);
    });
    return unsubscribe;
  }, []);

  // Listen for new polls
  useEffect(() => {
    const unsubscribe = eventBus.on<Poll>('poll:created', (created) => {
      setPolls((prev) => [created, ...prev]);
    });
    return unsubscribe;
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadFeed();
    }, [])
  );

  useEffect(() => {
    const unsubscribe = eventBus.on('feed:scroll-to-top', () => {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    combineFeed();
  }, [posts, polls, sortBy, filterBy, user]);

  const loadFeed = async () => {
    try {
      setLoading(true);
      const [fetchedPosts, fetchedPolls] = await Promise.all([
        apiClient.getPosts(),
        apiClient.getPolls(),
      ]);

      const transformedPosts: Post[] = fetchedPosts.map((p: any) => {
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

    // Filtering
    const filtered = combined.filter((item) => {
      // Remove buried posts (unless owner)
      if (item.type === 'post') {
        const downvotes = item.downvotes ?? 0;
        const isOwner = user ? item.userId === user.id : false;
        if (downvotes >= 3 && !isOwner) return false;
      }

      // Apply User Filters
      if (filterBy === 'verified') {
        if (!item.user?.cryptoVerified) return false;
      } else if (filterBy === 'polls') {
        if (item.type !== 'poll') return false;
      } else if (filterBy === 'wealth') {
        const netWorth = item.user?.netWorth ?? 0;
        if (netWorth <= 0) return false;
      }

      return true;
    });

    // Sorting Helpers
    const getScore = (item: FeedItem) => {
      if (item.type === 'poll') {
        const totalVotes = item.options.reduce((sum, opt) => sum + opt.votes, 0);
        return (item.upvotes ?? 0) - (item.downvotes ?? 0) + totalVotes;
      }
      return (item.likes ?? 0) + (item.upvotes ?? 0) - (item.downvotes ?? 0) + (item.replyCount ?? 0);
    };

    // Date ranges for Top Sorting
    const now = new Date().getTime();
    const oneDay = 24 * 60 * 60 * 1000;
    const oneWeek = 7 * oneDay;
    const oneMonth = 30 * oneDay;

    // Sorting
    switch (sortBy) {
      case 'new':
        filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        break;
      case 'old':
        filtered.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        break;
      case 'netWorth':
        filtered.sort((a, b) => {
          const aWorth = itemUserNetWorth(a);
          const bWorth = itemUserNetWorth(b);
          return bWorth - aWorth;
        });
        break;
      case 'top_all':
        filtered.sort((a, b) => getScore(b) - getScore(a));
        break;
      case 'top_week':
        filtered.sort((a, b) => {
          // Prioritize items from this week
          const aInWeek = (now - a.createdAt.getTime()) < oneWeek;
          const bInWeek = (now - b.createdAt.getTime()) < oneWeek;
          if (aInWeek && !bInWeek) return -1;
          if (!aInWeek && bInWeek) return 1;
          return getScore(b) - getScore(a);
        });
        break;
      case 'top_month':
        filtered.sort((a, b) => {
          const aInMonth = (now - a.createdAt.getTime()) < oneMonth;
          const bInMonth = (now - b.createdAt.getTime()) < oneMonth;
          if (aInMonth && !bInMonth) return -1;
          if (!aInMonth && bInMonth) return 1;
          return getScore(b) - getScore(a);
        });
        break;
    }
    setFeedItems(filtered);
  };

  const itemUserNetWorth = (item: FeedItem) => {
      return item.user?.netWorth ?? 0;
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    loadFeed();
  }, []);

  // Interactions
  const handleLike = async (postId: string) => {
    if (!user) return;
    try {
      await apiClient.likePost(postId, user.id);
      setPosts((prev) => prev.map((post) => {
        if (post.id === postId) {
          const isLiked = post.likedBy.includes(user.id);
          return {
            ...post,
            likes: isLiked ? post.likes - 1 : post.likes + 1,
            likedBy: isLiked ? post.likedBy.filter(id => id !== user.id) : [...post.likedBy, user.id],
          };
        }
        return post;
      }));
    } catch (error) {
      Alert.alert('Error', 'Failed to like post');
    }
  };

  const updatePostVotes = (postId: string, stats: any) => {
    setPosts((prev) => prev.map((post) => {
      if (post.id !== postId) return post;
      return {
        ...post,
        upvotes: stats?.upvotes ?? 0,
        downvotes: stats?.downvotes ?? 0,
        upvotedBy: stats?.upvotedBy ?? [],
        downvotedBy: stats?.downvotedBy ?? [],
        averageUpvoteNetWorth: stats?.averageUpvoteNetWorth || 0,
        averageDownvoteNetWorth: stats?.averageDownvoteNetWorth || 0,
      };
    }));
  };

  const handleUpvote = async (postId: string) => {
    if (!user) return;
    try {
      const response = await apiClient.upvotePost(postId, user.id);
      updatePostVotes(postId, response?.stats);
    } catch (error) {
      Alert.alert('Error', 'Failed to upvote');
    }
  };

  const handleDownvote = async (postId: string) => {
    if (!user) return;
    try {
      const response = await apiClient.downvotePost(postId, user.id);
      updatePostVotes(postId, response?.stats);
    } catch (error) {
      Alert.alert('Error', 'Failed to downvote');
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
      setPosts((prev) => prev.map((post) => {
        if (post.id === postId) {
          const isReposted = result.reposted;
          return {
            ...post,
            repostCount: isReposted ? (post.repostCount || 0) + 1 : Math.max(0, (post.repostCount || 0) - 1),
            repostedByUsers: isReposted
              ? [...(post.repostedByUsers || []), { id: user.id, username: user.username, displayName: user.displayName }]
              : (post.repostedByUsers || []).filter((r: any) => r.id !== user.id),
          };
        }
        return post;
      }));
    } catch (error) {
      Alert.alert('Error', 'Failed to repost');
    }
  };

  const handleQuickReply = (postId: string) => {
    navigation.navigate('PostDetail' as never, { postId, autoFocusReply: true } as never);
  };

  const handleVote = async (pollId: string, optionId: string) => {
    if (!user) return;
    try {
      await apiClient.votePoll(pollId, optionId, user.id);
      loadFeed();
    } catch (error) {
      Alert.alert('Error', 'Failed to vote');
    }
  };

  const updatePollVotes = (pollId: string, stats: any) => {
    setPolls((prev) => prev.map((poll) => {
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
    }));
  };

  const handlePollUpvote = async (pollId: string) => {
    if (!user) return;
    try {
      const response = await apiClient.upvotePoll(pollId, user.id);
      updatePollVotes(pollId, response?.stats);
    } catch (error) {
      Alert.alert('Error', 'Failed to upvote');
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
          onReply={() => handleQuickReply(item.id)}
          isReposted={isReposted}
        />
      );
    } else {
      return (
        <PollCard
          poll={item}
          onVote={handleVote}
          onPress={handlePostPress}
          onUserPress={handleUserPress}
          onUpvote={handlePollUpvote}
          onReply={() => handleQuickReply(item.id)}
        />
      );
    }
  };

  // Dropdown Item Component
  const SortOption = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
    <TouchableOpacity style={styles.modalOption} onPress={onPress}>
      <Text style={[styles.modalText, active && { color: '#00ba7c', fontWeight: 'bold' }, { color: theme.colors.text }]}>
        {label}
      </Text>
      {active && <Ionicons name="checkmark" size={20} color="#00ba7c" />}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        ref={flatListRef}
        data={feedItems}
        renderItem={renderFeedItem}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: 110, paddingTop: TOP_INSET + 60 }}
        contentInsetAdjustmentBehavior="never"
      />

      {/* Persistent Header */}
      <View style={[styles.feedHeader, { backgroundColor: theme.colors.background, borderBottomColor: theme.colors.border }]}>
        <View style={styles.headerContent}>
          {/* Left Spacer/Action */}
          <View style={{ width: 40 }} />

          {/* Brand Name - $STACKD logo in green */}
          <TouchableOpacity onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })}>
            <Text style={styles.brandName}>$STACKD</Text>
          </TouchableOpacity>

          {/* Right Action: Sort Menu */}
          <View style={{ width: 40, alignItems: 'flex-end' }}>
            <TouchableOpacity
              style={styles.sortButton}
              onPress={() => setShowSortMenu(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="options-outline" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </View>

      </View>

      {/* Sort/Filter Menu Modal */}
      <Modal
        visible={showSortMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSortMenu(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowSortMenu(false)}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>View</Text>
            <SortOption label="Everything" active={filterBy === 'all'} onPress={() => { setFilterBy('all'); setShowSortMenu(false); }} />
            <SortOption label="Polls Only" active={filterBy === 'polls'} onPress={() => { setFilterBy('polls'); setShowSortMenu(false); }} />
            <SortOption label="Verified Only" active={filterBy === 'verified'} onPress={() => { setFilterBy('verified'); setShowSortMenu(false); }} />
            <SortOption label="High Net Worth" active={filterBy === 'wealth'} onPress={() => { setFilterBy('wealth'); setShowSortMenu(false); }} />

            <View style={[styles.modalSeparator, { backgroundColor: theme.colors.border }]} />

            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>Sort By</Text>
            <SortOption label="Latest" active={sortBy === 'new'} onPress={() => { setSortBy('new'); setShowSortMenu(false); }} />
            <SortOption label="Top (All Time)" active={sortBy === 'top_all'} onPress={() => { setSortBy('top_all'); setShowSortMenu(false); }} />
            <SortOption label="Top (This Week)" active={sortBy === 'top_week'} onPress={() => { setSortBy('top_week'); setShowSortMenu(false); }} />
            <SortOption label="Top (This Month)" active={sortBy === 'top_month'} onPress={() => { setSortBy('top_month'); setShowSortMenu(false); }} />
            <SortOption label="Wealthiest User" active={sortBy === 'netWorth'} onPress={() => { setSortBy('netWorth'); setShowSortMenu(false); }} />
          </View>
        </Pressable>
      </Modal>

      {/* Profile Sidesheet Modal */}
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: 16,
    borderWidth: 1,
    width: 280,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  modalOption: {
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalText: {
    fontSize: 16,
  },
  modalTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 8,
    opacity: 0.6,
  },
  modalSeparator: {
    height: 1,
    width: '100%',
    marginVertical: 8,
  },
  feedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TOP_INSET + 50,
    paddingTop: TOP_INSET,
    paddingHorizontal: 16,
    justifyContent: 'center',
    zIndex: 999,
    borderBottomWidth: 1,
    elevation: 4,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 50,
    paddingBottom: 4,
  },
  brandName: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: '#00ba7c',
  },
  sortButton: {
    padding: 4,
  },
  activeFilterContainer: {},
  activeFilterText: {},
});
