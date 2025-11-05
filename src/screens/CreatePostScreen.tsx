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

export default function CreatePostScreen() {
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
    navigation.setOptions({
      headerLeft: undefined,
    });
    // Request permissions for image picker
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to upload images!');
      }
    })();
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
      const result = await apiClient.createPost({
        id: newPostId,
        userId: user.id,
        content: newPostText,
        imageUri: selectedImage || undefined,
      });

      console.log('Post created successfully:', result);

      setNewPostText('');
      setSelectedImage(null);
      // Navigate to Feed tab after posting (feed will auto-refresh via useFocusEffect)
      const parent = navigation.getParent();
      if (parent) {
        parent.navigate('Feed' as never);
      }
      Alert.alert('Success', 'Post created successfully!');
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

      setPollQuestion('');
      setPollOptions(['', '']);
      // Navigate to Polls tab after creating poll
      const parent = navigation.getParent();
      if (parent) {
        parent.navigate('Polls' as never);
      }
      Alert.alert('Success', 'Poll created successfully!');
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
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: '#888' }]}>
                  <Ionicons name="person" size={20} color="#fff" />
                </View>
              )}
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
                    <TouchableOpacity
                      style={styles.removeImageButton}
                      onPress={() => setSelectedImage(null)}
                    >
                      <Ionicons name="close-circle" size={24} color={theme.colors.error} />
                    </TouchableOpacity>
                  </View>
                )}
                <TouchableOpacity
                  style={styles.imageButton}
                  onPress={handlePickImage}
                >
                  <Ionicons name="image-outline" size={20} color={theme.colors.primary} />
                  <Text style={[styles.imageButtonText, { color: theme.colors.primary }]}>Add Image</Text>
                </TouchableOpacity>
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
            <TouchableOpacity
              onPress={() => setPollOptions([...pollOptions, ''])}
              style={styles.addOptionButton}
            >
              <Text style={[styles.addOptionText, { color: theme.colors.primary }]}>+ Add Option</Text>
            </TouchableOpacity>
            <View style={styles.composerActions}>
              <TouchableOpacity
                onPress={() => {
                  const parent = navigation.getParent();
                  if (parent) {
                    parent.navigate('Polls' as never);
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
    padding: 16,
    gap: 12,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: 'center',
  },
  modeButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  composer: {
    padding: 16,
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
  composerContent: {
    flex: 1,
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
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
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
  postButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  addOptionButton: {
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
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
