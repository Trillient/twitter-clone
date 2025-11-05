import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import PostCard from '../components/PostCard';
import ProfileSidesheet from '../components/ProfileSidesheet';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useProfileSheet } from '../contexts/ProfileSheetContext';
import { apiClient } from '../utils/api';

export default function MainFeedScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const [posts, setPosts] = useState<Post[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const { showProfileSheet, setShowProfileSheet } = useProfileSheet();

  useEffect(() => {
    loadPosts();
  }, []);

  // Refresh posts when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadPosts();
    }, [])
  );

  const loadPosts = async () => {
    try {
      setLoading(true);
      const fetchedPosts = await apiClient.getPosts();
      // Transform API response to Post format
      const transformedPosts: Post[] = fetchedPosts.map((p: any) => {
        // Debug: log posts with images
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
        };
      });
      setPosts(transformedPosts);
    } catch (error) {
      console.error('Error loading posts:', error);
      Alert.alert('Error', 'Failed to load posts');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    loadPosts();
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

  const handleDelete = async (postId: string) => {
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
              await apiClient.deletePost(postId, user.id);
              // Remove post from list
              setPosts((prevPosts) => prevPosts.filter((post) => post.id !== postId));
            } catch (error: any) {
              console.error('Error deleting post:', error);
              Alert.alert('Error', error.message || 'Failed to delete post');
            }
          },
        },
      ]
    );
  };

  useEffect(() => {
    // No need to set headerLeft here since it's set in AppNavigator
  }, [navigation]);

  const renderPost = ({ item }: { item: Post }) => {
    const isReposted = user ? (item.repostedByUsers?.some((r: any) => r.id === user.id) || item.repostedBy?.id === user.id) : false;
    return (
      <PostCard 
        post={item} 
        onLike={handleLike} 
        onPress={handlePostPress} 
        onUserPress={handleUserPress} 
        onRepost={handleRepost}
        onDelete={handleDelete}
        isReposted={isReposted}
      />
    );
  };

  const handleNavigate = (screen: string) => {
    navigation.navigate(screen as never);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={posts}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  profileButton: {
    marginLeft: 16,
  },
  profileAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

