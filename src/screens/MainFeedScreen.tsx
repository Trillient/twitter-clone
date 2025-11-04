import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Alert,
} from 'react-native';
import PostCard from '../components/PostCard';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';

export default function MainFeedScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [newPostText, setNewPostText] = useState('');
  const [showComposer, setShowComposer] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async () => {
    try {
      setLoading(true);
      const fetchedPosts = await apiClient.getPosts();
      // Transform API response to Post format
      const transformedPosts: Post[] = fetchedPosts.map((p: any) => ({
        id: p.id,
        userId: p.userId,
        user: p.user,
        content: p.content,
        createdAt: new Date(p.createdAt),
        likes: p.likes,
        likedBy: p.likedBy || [],
        replies: [],
        cryptoVerified: p.cryptoVerified,
      }));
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

  const handlePost = async () => {
    if (!user) return;
    
    if (newPostText.trim()) {
      try {
        const newPostId = Date.now().toString();
        await apiClient.createPost({
          id: newPostId,
          userId: user.id,
          content: newPostText,
        });
        
        // Optimistically add post
        const newPost: Post = {
          id: newPostId,
          userId: user.id,
          user: user,
          content: newPostText,
          createdAt: new Date(),
          likes: 0,
          likedBy: [],
          replies: [],
          cryptoVerified: user.cryptoVerified,
        };
        setPosts([newPost, ...posts]);
        setNewPostText('');
        setShowComposer(false);
      } catch (error) {
        console.error('Error creating post:', error);
        Alert.alert('Error', 'Failed to create post');
      }
    }
  };

  const renderPost = ({ item }: { item: Post }) => (
    <PostCard post={item} onLike={handleLike} />
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={posts}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View style={[styles.composer, { borderBottomColor: theme.colors.border }]}>
            {showComposer ? (
              <>
                <TextInput
                  style={[styles.input, { 
                    borderColor: theme.colors.inputBorder, 
                    backgroundColor: theme.colors.inputBackground,
                    color: theme.colors.text
                  }]}
                  placeholder="What's happening?"
                  multiline
                  value={newPostText}
                  onChangeText={setNewPostText}
                  placeholderTextColor={theme.colors.placeholder}
                />
                <View style={styles.composerActions}>
                  <TouchableOpacity
                    onPress={() => setShowComposer(false)}
                    style={styles.cancelButton}
                  >
                    <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handlePost}
                    style={[
                      styles.postButton,
                      { backgroundColor: theme.colors.primary },
                      !newPostText.trim() && { backgroundColor: theme.colors.textSecondary },
                    ]}
                  >
                    <Text style={styles.postButtonText}>Post</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <TouchableOpacity
                onPress={() => setShowComposer(true)}
                style={[styles.composerTrigger, { backgroundColor: theme.colors.inputBackground }]}
              >
                <Text style={[styles.composerTriggerText, { color: theme.colors.placeholder }]}>What's happening?</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  composer: {
    padding: 16,
    borderBottomWidth: 1,
  },
  composerTrigger: {
    padding: 12,
    borderRadius: 24,
  },
  composerTriggerText: {
    fontSize: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 80,
    marginBottom: 12,
  },
  composerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  cancelText: {
    fontSize: 16,
  },
  postButton: {
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  postButtonDisabled: {
    backgroundColor: '#aab8c2',
  },
  postButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});

