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
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import PostCard from '../components/PostCard';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';

export default function MainFeedScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const [posts, setPosts] = useState<Post[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [newPostText, setNewPostText] = useState('');
  const [showComposer, setShowComposer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isFocused, setIsFocused] = useState(false);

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
        replyCount: p.replyCount || 0,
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
        setIsFocused(false);
      } catch (error) {
        console.error('Error creating post:', error);
        Alert.alert('Error', 'Failed to create post');
      }
    }
  };

  const handlePostPress = (postId: string) => {
    navigation.navigate('PostDetail' as never, { postId } as never);
  };

  const handleUserPress = (userId: string) => {
    navigation.navigate('UserProfile' as never, { userId } as never);
  };

  const renderPost = ({ item }: { item: Post }) => (
    <PostCard post={item} onLike={handleLike} onPress={handlePostPress} onUserPress={handleUserPress} />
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
                <View style={styles.composerHeader}>
                  <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
                    <Text style={styles.avatarText}>
                      {user?.displayName.charAt(0).toUpperCase() || 'U'}
                    </Text>
                  </View>
                  <View style={styles.composerContent}>
                    <TextInput
                      style={[styles.input, { 
                        borderColor: isFocused ? theme.colors.primary : theme.colors.inputBorder, 
                        backgroundColor: theme.colors.inputBackground,
                        color: theme.colors.text
                      }]}
                      placeholder="What's happening?"
                      multiline
                      value={newPostText}
                      onChangeText={setNewPostText}
                      placeholderTextColor={theme.colors.placeholder}
                      onFocus={() => setIsFocused(true)}
                      onBlur={() => setIsFocused(false)}
                      autoFocus
                    />
                    <View style={styles.composerActions}>
                      <View style={styles.charCount}>
                        <Text style={[styles.charCountText, { 
                          color: newPostText.length > 280 ? theme.colors.error : theme.colors.textSecondary
                        }]}>
                          {newPostText.length}/280
                        </Text>
                      </View>
                      <View style={styles.actionButtons}>
                        <TouchableOpacity
                          onPress={() => {
                            setShowComposer(false);
                            setNewPostText('');
                            setIsFocused(false);
                          }}
                          style={styles.cancelButton}
                        >
                          <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={handlePost}
                          style={[
                            styles.postButton,
                            { backgroundColor: theme.colors.primary },
                            (!newPostText.trim() || newPostText.length > 280) && { opacity: 0.5 },
                          ]}
                          disabled={!newPostText.trim() || newPostText.length > 280}
                        >
                          <Text style={styles.postButtonText}>Post</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              </>
            ) : (
              <TouchableOpacity
                onPress={() => setShowComposer(true)}
                style={[styles.composerTrigger, { backgroundColor: theme.colors.inputBackground, borderColor: theme.colors.inputBorder }]}
              >
                <View style={[styles.avatarSmall, { backgroundColor: theme.colors.primary }]}>
                  <Text style={styles.avatarTextSmall}>
                    {user?.displayName.charAt(0).toUpperCase() || 'U'}
                  </Text>
                </View>
                <Text style={[styles.composerTriggerText, { color: theme.colors.placeholder }]}>What's happening?</Text>
                <View style={styles.triggerIcons}>
                  <Ionicons name="image-outline" size={20} color={theme.colors.primary} />
                </View>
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
  composerHeader: {
    flexDirection: 'row',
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
  avatarSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarTextSmall: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  composerContent: {
    flex: 1,
  },
  composerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 24,
    borderWidth: 1,
  },
  composerTriggerText: {
    flex: 1,
    fontSize: 16,
  },
  triggerIcons: {
    flexDirection: 'row',
    gap: 12,
  },
  input: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    minHeight: 100,
    marginBottom: 12,
    textAlignVertical: 'top',
  },
  composerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  charCount: {
    paddingVertical: 4,
  },
  charCountText: {
    fontSize: 14,
  },
  actionButtons: {
    flexDirection: 'row',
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

