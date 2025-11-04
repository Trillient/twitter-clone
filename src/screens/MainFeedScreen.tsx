import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import PostCard from '../components/PostCard';
import { Post } from '../types';
import { mockPosts, mockCurrentUser } from '../utils/mockData';

export default function MainFeedScreen() {
  const [posts, setPosts] = useState<Post[]>(mockPosts);
  const [refreshing, setRefreshing] = useState(false);
  const [newPostText, setNewPostText] = useState('');
  const [showComposer, setShowComposer] = useState(false);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    // Simulate refresh
    setTimeout(() => {
      setPosts(mockPosts);
      setRefreshing(false);
    }, 1000);
  }, []);

  const handleLike = (postId: string) => {
    setPosts((prevPosts) =>
      prevPosts.map((post) => {
        if (post.id === postId) {
          const isLiked = post.likedBy.includes(mockCurrentUser.id);
          return {
            ...post,
            likes: isLiked ? post.likes - 1 : post.likes + 1,
            likedBy: isLiked
              ? post.likedBy.filter((id) => id !== mockCurrentUser.id)
              : [...post.likedBy, mockCurrentUser.id],
          };
        }
        return post;
      })
    );
  };

  const handlePost = () => {
    if (newPostText.trim()) {
      const newPost: Post = {
        id: Date.now().toString(),
        userId: mockCurrentUser.id,
        user: mockCurrentUser,
        content: newPostText,
        createdAt: new Date(),
        likes: 0,
        likedBy: [],
        replies: [],
        cryptoVerified: mockCurrentUser.cryptoVerified,
      };
      setPosts([newPost, ...posts]);
      setNewPostText('');
      setShowComposer(false);
    }
  };

  const renderPost = ({ item }: { item: Post }) => (
    <PostCard post={item} onLike={handleLike} />
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View style={styles.composer}>
            {showComposer ? (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="What's happening?"
                  multiline
                  value={newPostText}
                  onChangeText={setNewPostText}
                  placeholderTextColor="#666"
                />
                <View style={styles.composerActions}>
                  <TouchableOpacity
                    onPress={() => setShowComposer(false)}
                    style={styles.cancelButton}
                  >
                    <Text style={styles.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handlePost}
                    style={[
                      styles.postButton,
                      !newPostText.trim() && styles.postButtonDisabled,
                    ]}
                  >
                    <Text style={styles.postButtonText}>Post</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <TouchableOpacity
                onPress={() => setShowComposer(true)}
                style={styles.composerTrigger}
              >
                <Text style={styles.composerTriggerText}>What's happening?</Text>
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
    backgroundColor: '#ffffff',
  },
  composer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  composerTrigger: {
    padding: 12,
    backgroundColor: '#f7f9fa',
    borderRadius: 24,
  },
  composerTriggerText: {
    color: '#666',
    fontSize: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e1e8ed',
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
    color: '#666',
    fontSize: 16,
  },
  postButton: {
    backgroundColor: '#1DA1F2',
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

