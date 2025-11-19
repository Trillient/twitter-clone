import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Alert,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { User, Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import PostCard from '../components/PostCard';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';
import Avatar from '../components/Avatar';

type TabType = 'posts' | 'likes' | 'replies';

export default function UserProfileScreen() {
  const { theme } = useTheme();
  const { user: currentUser } = useAuth();
  const route = useRoute();
  const navigation = useNavigation();
  const { userId } = route.params as { userId: string };

  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('posts');
  const [posts, setPosts] = useState<Post[]>([]);
  const [likedPosts, setLikedPosts] = useState<Post[]>([]);
  const [replyPosts, setReplyPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);

  useEffect(() => {
    loadUser();
  }, [userId]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, activeTab]);

  const loadUser = async () => {
    try {
      setLoading(true);
      const userData = await apiClient.getUser(userId);
      setUser({
        id: userData.id,
        username: userData.username,
        displayName: userData.display_name,
        avatar: userData.avatar,
        netWorth: parseFloat(userData.net_worth),
        cryptoVerified: Boolean(userData.crypto_verified),
        btcAddress: userData.btc_address,
      });
    } catch (error) {
      console.error('Error loading user:', error);
      Alert.alert('Error', 'Failed to load user profile');
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    if (!user) return;
    try {
      setLoadingPosts(true);
      if (activeTab === 'posts') {
        const postsData = await apiClient.getUserPosts(user.id);
        const transformedPosts: Post[] = postsData.map((p: any) => ({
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
        }));
        setPosts(transformedPosts);
      } else if (activeTab === 'likes') {
        const likedPostsData = await apiClient.getUserLikedPosts(user.id);
        const transformedPosts: Post[] = likedPostsData.map((p: any) => ({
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
        }));
        setLikedPosts(transformedPosts);
      } else if (activeTab === 'replies') {
        const replyPostsData = await apiClient.getUserReplyPosts(user.id);
        const transformedPosts: Post[] = replyPostsData.map((p: any) => ({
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
        }));
        setReplyPosts(transformedPosts);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoadingPosts(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!currentUser) return;

    try {
      await apiClient.likePost(postId, currentUser.id);
      const updatePosts = (postList: Post[]) =>
        postList.map((post) => {
          if (post.id === postId) {
            const isLiked = post.likedBy.includes(currentUser.id);
            return {
              ...post,
              likes: isLiked ? post.likes - 1 : post.likes + 1,
              likedBy: isLiked
                ? post.likedBy.filter((id) => id !== currentUser.id)
                : [...post.likedBy, currentUser.id],
            };
          }
          return post;
        });
      setPosts(updatePosts);
      setLikedPosts(updatePosts);
      setReplyPosts(updatePosts);
    } catch (error) {
      console.error('Error liking post:', error);
      Alert.alert('Error', 'Failed to like post');
    }
  };

  const handlePostPress = (postId: string) => {
    navigation.navigate('PostDetail' as never, { postId } as never);
  };

  const handleDelete = async (postId: string) => {
    if (!currentUser) return;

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
              await apiClient.deletePost(postId, currentUser.id);
              // Remove post from lists
              setPosts((prevPosts) => prevPosts.filter((post) => post.id !== postId));
              setLikedPosts((prevPosts) => prevPosts.filter((post) => post.id !== postId));
              setReplyPosts((prevPosts) => prevPosts.filter((post) => post.id !== postId));
            } catch (error: any) {
              console.error('Error deleting post:', error);
              Alert.alert('Error', error.message || 'Failed to delete post');
            }
          },
        },
      ]
    );
  };

  const handleDM = () => {
    if (!currentUser || !user) return;
    (navigation as any).navigate('DMs', {
      screen: 'Chat',
      params: { otherUserId: user.id },
    });
  };

  const formatNetWorth = (amount: number): string => {
    if (amount >= 1000000) {
      return `$${(amount / 1000000).toFixed(2)}M`;
    }
    if (amount >= 1000) {
      return `$${(amount / 1000).toFixed(2)}K`;
    }
    return `$${amount.toFixed(2)}`;
  };

  const getCurrentPosts = () => {
    if (activeTab === 'posts') return posts;
    if (activeTab === 'likes') return likedPosts;
    return replyPosts;
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.text }]}>User not found</Text>
      </View>
    );
  }

  const isOwnProfile = currentUser?.id === user.id;
  const currentPosts = getCurrentPosts();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <TopOverlay height={TOP_INSET} />
      <View style={styles.contentWrapper}>
      {/* Compact Profile Header */}
      <View style={[styles.profileHeader, { borderBottomColor: theme.colors.border }]}>
        <View style={styles.profileTop}>
          <View style={styles.avatarWrapper}>
            <Avatar user={user} size={40} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={[styles.displayName, { color: theme.colors.text }]}>
              {user.displayName}
            </Text>
            <Text style={[styles.username, { color: theme.colors.textSecondary }]}>
              @{user.username}
            </Text>
            <View style={styles.netWorthRow}>
              <Text style={[styles.netWorthText, { color: '#00ba7c' }]}>
                {formatNetWorth(user.netWorth)}
              </Text>
              {user.cryptoVerified && (
                <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                  <Text style={styles.verifiedText}>₿</Text>
                </View>
              )}
            </View>
          </View>
        </View>
        {!isOwnProfile && (
          <TouchableOpacity
            style={[styles.dmButton, { backgroundColor: theme.colors.primary }]}
            onPress={handleDM}
          >
            <Ionicons name="mail-outline" size={16} color="#fff" />
            <Text style={styles.dmButtonText}>Message</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tabs */}
      <View style={[styles.tabsContainer, { borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'posts' && styles.activeTab]}
          onPress={() => setActiveTab('posts')}
        >
          <Text style={[styles.tabText, { color: activeTab === 'posts' ? theme.colors.text : theme.colors.textSecondary }]}>
            Posts
          </Text>
          {activeTab === 'posts' && <View style={[styles.tabIndicator, { backgroundColor: theme.colors.primary }]} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'likes' && styles.activeTab]}
          onPress={() => setActiveTab('likes')}
        >
          <Text style={[styles.tabText, { color: activeTab === 'likes' ? theme.colors.text : theme.colors.textSecondary }]}>
            Likes
          </Text>
          {activeTab === 'likes' && <View style={[styles.tabIndicator, { backgroundColor: theme.colors.primary }]} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'replies' && styles.activeTab]}
          onPress={() => setActiveTab('replies')}
        >
          <Text style={[styles.tabText, { color: activeTab === 'replies' ? theme.colors.text : theme.colors.textSecondary }]}>
            Replies
          </Text>
          {activeTab === 'replies' && <View style={[styles.tabIndicator, { backgroundColor: theme.colors.primary }]} />}
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loadingPosts ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      ) : currentPosts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
            {activeTab === 'posts' && `${user.displayName} hasn't posted anything yet`}
            {activeTab === 'likes' && `${user.displayName} hasn't liked anything yet`}
            {activeTab === 'replies' && `${user.displayName} hasn't replied to anything yet`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={currentPosts}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onLike={handleLike}
              onPress={handlePostPress}
              onUserPress={(userId) => navigation.navigate('UserProfile' as never, { userId } as never)}
              onDelete={handleDelete}
            />
          )}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 120 }}
        />
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    zIndex: 1,
  },
  contentWrapper: {
    flex: 1,
    paddingTop: TOP_INSET,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
  },
  profileHeader: {
    padding: 16,
    borderBottomWidth: 1,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarWrapper: {
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  displayName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  username: {
    fontSize: 14,
    marginBottom: 8,
  },
  netWorthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  netWorthText: {
    fontSize: 16,
    fontWeight: '600',
  },
  verifiedBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  dmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    gap: 6,
    marginTop: 8,
  },
  dmButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    position: 'relative',
  },
  activeTab: {
    // Active tab styling
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
