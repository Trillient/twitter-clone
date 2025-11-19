import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import eventBus from '../utils/eventBus';
import Avatar from '../components/Avatar';

interface CreatePostScreenProps {
  isSheet?: boolean;
}

export default function CreatePostScreen({ isSheet }: CreatePostScreenProps) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const [mode, setMode] = useState<'post' | 'poll'>('post');
  const [newPostText, setNewPostText] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [isFocused, setIsFocused] = useState(false);
  const [posting, setPosting] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    // Remove headerLeft override so back button can show when navigated to
    if (!isSheet) {
      navigation.setOptions({
        headerLeft: undefined,
      });
    }
    // Request permissions for image picker
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to upload images!');
      }
    })();

    // Reset form when screen is focused
    const unsubscribe = navigation.addListener('focus', () => {
      setPollQuestion('');
      setPollOptions(['', '']);
      setNewPostText('');
      setSelectedImage(null);
    });

    return unsubscribe;
  }, [navigation]);

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const extractMentions = (text: string): string[] => {
    const mentionRegex = /@(\w+)/g;
    const mentions: string[] = [];
    let match;
    while ((match = mentionRegex.exec(text)) !== null) {
      mentions.push(match[1]); // Extract username without @
    }
    return [...new Set(mentions)]; // Remove duplicates
  };

  const handlePost = async () => {
    if (!user) return;

    if (!newPostText.trim() && !selectedImage) {
      Alert.alert('Error', 'Please enter some content or add an image');
      return;
    }

    if (newPostText.length > 280) {
      Alert.alert('Error', 'Post must be 280 characters or less');
      return;
    }

    try {
      setPosting(true);
      const newPostId = Date.now().toString();
      const mentionedUsernames = extractMentions(newPostText);

      const result = await apiClient.createPost({
        id: newPostId,
        userId: user.id,
        content: newPostText,
        imageUri: selectedImage || undefined,
        mentionedUsers: mentionedUsernames.length > 0 ? mentionedUsernames : undefined,
      } as any);

      console.log('Post created successfully:', result);

      // Construct the new post for immediate UI insertion
      const createdPost: any = {
        id: newPostId,
        userId: user.id,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatar: user.avatar,
          netWorth: user.netWorth,
          cryptoVerified: user.cryptoVerified,
          btcAddress: user.btcAddress,
        },
        content: newPostText,
        createdAt: new Date(),
        likes: 0,
        likedBy: [],
        replies: [],
        replyCount: 0,
        cryptoVerified: user.cryptoVerified,
        imageUrl: result?.imageUrl || null,
        mentionedUsers: mentionedUsernames,
        upvotes: 0,
        downvotes: 0,
        upvotedBy: [],
        downvotedBy: [],
        averageUpvoteNetWorth: 0,
        averageDownvoteNetWorth: 0,
      };

      // Emit to feed and close the composer sheet
      eventBus.emit('post:created', createdPost);
      // Ensure feed scrolls to the new post at the top
      eventBus.emit('feed:scroll-to-top', null);
      eventBus.emit('create:close-sheet', null);

      // Clean up composer inputs
      setNewPostText('');
      setSelectedImage(null);

      // Ensure Feed tab is focused
      const parent = navigation.getParent();
      if (parent) {
        parent.navigate('Feed' as never);
      }
    } catch (error) {
      console.error('Error creating post:', error);
      Alert.alert('Error', 'Failed to create post');
    } finally {
      setPosting(false);
    }
  };

  const handleCreatePoll = async () => {
    if (!user) return;

    if (!pollQuestion.trim() || !pollOptions.every((opt) => opt.trim())) {
      Alert.alert('Error', 'Please fill in the question and all options');
      return;
    }

    try {
      setPosting(true);
      const pollId = Date.now().toString();
      await apiClient.createPoll({
        id: pollId,
        userId: user.id,
        question: pollQuestion.trim(),
        options: pollOptions.filter(opt => opt.trim()).map((opt, idx) => ({
          id: `option-${pollId}-${idx}`,
          text: opt.trim(),
        })),
      });

      // Construct the poll object and broadcast so feed can prepend immediately
      const createdPoll: any = {
        id: pollId,
        userId: user.id,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatar: user.avatar,
          netWorth: user.netWorth,
          cryptoVerified: user.cryptoVerified,
          btcAddress: user.btcAddress,
        },
        question: pollQuestion.trim(),
        options: pollOptions.filter(opt => opt.trim()).map((opt, idx) => ({ id: `option-${pollId}-${idx}`, text: opt.trim(), votes: 0, voters: [], averageNetWorth: 0 })),
        createdAt: new Date(),
        expiresAt: undefined,
        upvotes: 0,
        downvotes: 0,
        upvotedBy: [],
        downvotedBy: [],
        viewCount: 0,
        replyCount: 0,
      };

      eventBus.emit('poll:created', createdPoll);
      eventBus.emit('create:close-sheet', null);

      setPollQuestion('');
      setPollOptions(['', '']);

      // Ensure Feed tab is focused
      const parent = navigation.getParent();
      if (parent) {
        parent.navigate('Feed' as never);
      }
    } catch (error) {
      console.error('Error creating poll:', error);
      Alert.alert('Error', 'Failed to create poll');
    } finally {
      setPosting(false);
    }
  };

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.text }]}>Please sign in to create content</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Mode Selector */}
        <View style={styles.modeSelector}>
          <TouchableOpacity
            style={[
              styles.modeButton,
              { backgroundColor: mode === 'post' ? theme.colors.primary : theme.colors.surface },
            ]}
            onPress={() => setMode('post')}
          >
            <Text style={[
              styles.modeButtonText,
              { color: mode === 'post' ? '#fff' : theme.colors.text },
            ]}>
              Post
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modeButton,
              { backgroundColor: mode === 'poll' ? theme.colors.primary : theme.colors.surface },
            ]}
            onPress={() => setMode('poll')}
          >
            <Text style={[
              styles.modeButtonText,
              { color: mode === 'poll' ? '#fff' : theme.colors.text },
            ]}>
              Poll
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'post' ? (
          <View style={styles.composer}>
            <View style={styles.composerHeader}>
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
                {selectedImage && (
                  <View style={styles.imagePreviewContainer}>
                    <Image source={{ uri: selectedImage }} style={styles.imagePreview} />
                    <TouchableOpacity style={styles.removeImageButton} onPress={() => setSelectedImage(null)}>
                      <Ionicons name="close-circle" size={24} color="#000" />
                    </TouchableOpacity>
                  </View>
                )}
                <View style={styles.composerActions}>
                   <TouchableOpacity onPress={handlePickImage} style={styles.iconButton}>
                      <Ionicons name="image-outline" size={24} color={theme.colors.primary} />
                   </TouchableOpacity>
                  <View style={styles.actionButtons}>
                    <View style={styles.charCount}>
                      <Text style={[styles.charCountText, {
                        color: newPostText.length > 280 ? theme.colors.error : theme.colors.textSecondary
                      }]}>
                        {newPostText.length}/280
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        if (isSheet) {
                          eventBus.emit('create:close-sheet', null);
                        }
                        const parent = navigation.getParent();
                        if (parent) {
                          parent.navigate('Feed' as never);
                        }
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
                        ((!newPostText.trim() && !selectedImage) || newPostText.length > 280 || posting) && { opacity: 0.5 },
                      ]}
                      disabled={((!newPostText.trim() && !selectedImage) || newPostText.length > 280 || posting)}
                    >
                      <Text style={styles.postButtonText}>
                        {posting ? 'Posting...' : 'Post'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.composer}>
            <TextInput
              style={[styles.input, {
                borderColor: theme.colors.inputBorder,
                backgroundColor: theme.colors.inputBackground,
                color: theme.colors.text
              }]}
              placeholder="Ask a question..."
              value={pollQuestion}
              onChangeText={setPollQuestion}
              placeholderTextColor={theme.colors.placeholder}
            />
            {pollOptions.map((opt, idx) => (
              <TextInput
                key={idx}
                style={[styles.input, {
                  borderColor: theme.colors.inputBorder,
                  backgroundColor: theme.colors.inputBackground,
                  color: theme.colors.text
                }]}
                placeholder={`Option ${idx + 1}`}
                value={opt}
                onChangeText={(text) => {
                  const newOptions = [...pollOptions];
                  newOptions[idx] = text;
                  setPollOptions(newOptions);
                }}
                placeholderTextColor={theme.colors.placeholder}
              />
            ))}
            {pollOptions.length < 5 && (
              <TouchableOpacity
                onPress={() => setPollOptions([...pollOptions, ''])}
                style={styles.addOptionButton}
              >
                <Text style={[styles.addOptionText, { color: theme.colors.primary }]}>+ Add Option</Text>
              </TouchableOpacity>
            )}
            <View style={styles.composerActions}>
              <TouchableOpacity
                onPress={() => {
                  if (isSheet) {
                    eventBus.emit('create:close-sheet', null);
                  }
                  const parent = navigation.getParent();
                  if (parent) {
                    parent.navigate('Feed' as never);
                  }
                }}
                style={styles.cancelButton}
              >
                <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreatePoll}
                style={[
                  styles.postButton,
                  { backgroundColor: theme.colors.primary },
                  (!pollQuestion.trim() || !pollOptions.every((opt) => opt.trim()) || posting) && { opacity: 0.5 },
                ]}
                disabled={!pollQuestion.trim() || !pollOptions.every((opt) => opt.trim()) || posting}
              >
                <Text style={styles.postButtonText}>
                  {posting ? 'Creating...' : 'Create Poll'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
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
  modeSelector: {
    flexDirection: 'row',
    padding: 12,
    gap: 10,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: 'center',
  },
  modeButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  composer: {
    padding: 12,
  },
  composerHeader: {
    flexDirection: 'row',
  },
  avatarContainer: {},
  composerContent: {
    flex: 1,
  },
  input: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 10,
    fontSize: 15,
    minHeight: 60,
    marginBottom: 10,
    textAlignVertical: 'top',
  },
  composerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  iconButton: {
    padding: 8,
  },
  charCount: {
    paddingVertical: 4,
    marginRight: 8,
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
  postButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  addOptionButton: {
    padding: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  addOptionText: {
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
    color: '#666',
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
  imagePreviewContainer: {
    position: 'relative',
    marginTop: 8,
    marginBottom: 8,
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  imageButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
