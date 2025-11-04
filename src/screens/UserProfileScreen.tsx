import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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

export default function UserProfileScreen() {
  const { theme } = useTheme();
  const { user: currentUser } = useAuth();
  const route = useRoute();
  const navigation = useNavigation();
  const { userId } = route.params as { userId: string };

  const [user, setUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);

  useEffect(() => {
    loadUser();
  }, [userId]);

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
      await loadPosts();
    } catch (error) {
      console.error('Error loading user:', error);
      Alert.alert('Error', 'Failed to load user profile');
    } finally {
      setLoading(false);
    }
  };

  const loadPosts = async () => {
    try {
      setLoadingPosts(true);
      const postsData = await apiClient.getUserPosts(userId);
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
    } catch (error) {
      console.error('Error loading posts:', error);
    } finally {
      setLoadingPosts(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!currentUser) return;

    try {
      await apiClient.likePost(postId, currentUser.id);
      setPosts((prevPosts) =>
        prevPosts.map((post) => {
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
        })
      );
    } catch (error) {
      console.error('Error liking post:', error);
      Alert.alert('Error', 'Failed to like post');
    }
  };

  const handlePostPress = (postId: string) => {
    navigation.navigate('PostDetail' as never, { postId } as never);
  };

  const handleDM = () => {
    if (!currentUser || !user) return;
    navigation.navigate('Chat' as never, { otherUserId: user.id } as never);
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

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.profileHeader, { borderBottomColor: theme.colors.border }]}>
        <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
          <Text style={styles.avatarText}>
            {user.displayName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.displayName, { color: theme.colors.text }]}>{user.displayName}</Text>
        <Text style={[styles.username, { color: theme.colors.textSecondary }]}>@{user.username}</Text>
        <View style={[styles.netWorthBadge, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.netWorthText, { color: '#00ba7c' }]}>
            {formatNetWorth(user.netWorth)}
          </Text>
        </View>
        {user.cryptoVerified && (
          <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
            <Text style={styles.verifiedText}>₿ Verified</Text>
          </View>
        )}
        {!isOwnProfile && (
          <TouchableOpacity
            style={[styles.dmButton, { backgroundColor: theme.colors.primary }]}
            onPress={handleDM}
          >
            <Ionicons name="mail-outline" size={20} color="#fff" />
            <Text style={styles.dmButtonText}>Message</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Posts</Text>
        {loadingPosts ? (
          <ActivityIndicator size="small" color={theme.colors.primary} style={styles.loadingPosts} />
        ) : posts.length === 0 ? (
          <Text style={[styles.noPostsText, { color: theme.colors.textSecondary }]}>
            No posts yet
          </Text>
        ) : (
          <FlatList
            data={posts}
            renderItem={({ item }) => (
              <PostCard post={item} onLike={handleLike} onPress={handlePostPress} />
            )}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  profileHeader: {
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  displayName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  username: {
    fontSize: 16,
    marginBottom: 12,
  },
  netWorthBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 8,
  },
  netWorthText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  verifiedBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 12,
  },
  verifiedText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  dmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    gap: 8,
  },
  dmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  loadingPosts: {
    marginVertical: 20,
  },
  noPostsText: {
    textAlign: 'center',
    marginVertical: 20,
    fontSize: 14,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
  },
});

