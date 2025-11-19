import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  FlatList,
  Platform,
  Image,
  Modal,
  KeyboardAvoidingView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import PostCard from '../components/PostCard';
import { signInWithApple, signInWithGoogle } from '../utils/auth';

type TabType = 'posts' | 'likes' | 'replies';

export default function AccountScreen() {
  const { theme } = useTheme();
  const { user, refreshUser, updateUserState, login, signup, loginWithGoogle } = useAuth();
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<TabType>('posts');
  const [editingName, setEditingName] = useState(false);
  const [editingUsername, setEditingUsername] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [likedPosts, setLikedPosts] = useState<Post[]>([]);
  const [replyPosts, setReplyPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authenticating, setAuthenticating] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [usernameModalVisible, setUsernameModalVisible] = useState(false);
  const [modalUsername, setModalUsername] = useState('');
  const [modalChecking, setModalChecking] = useState(false);
  const [modalAvailable, setModalAvailable] = useState<boolean | null>(null);
  const [savingModalUsername, setSavingModalUsername] = useState(false);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, activeTab]);

  useEffect(() => {
    // Request permissions for image picker
    (async () => {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to upload profile pictures!');
        }
      }
    })();
  }, []);

  useEffect(() => {
    console.log('Username modal effect:', {
      hasUser: !!user,
      usernameFinalized: user?.usernameFinalized,
      modalVisible: usernameModalVisible
    });

    if (user && user.usernameFinalized === false && !usernameModalVisible) {
      console.log('Opening username modal');
      setModalUsername(user.username);
      setModalAvailable(null);
      setUsernameModalVisible(true);
    }

    if ((!user || user.usernameFinalized !== false) && usernameModalVisible) {
      console.log('Closing username modal via effect');
      setUsernameModalVisible(false);
    }
  }, [user, usernameModalVisible]);

  const loadData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      if (activeTab === 'posts') {
        const posts = await apiClient.getUserPosts(user.id);
        const transformedPosts: Post[] = posts.map((p: any) => ({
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
          imageUrl: p.imageUrl,
          isRepost: p.isRepost || false,
          repostedAt: p.repostedAt ? new Date(p.repostedAt) : undefined,
          upvotes: p.upvotes || 0,
          downvotes: p.downvotes || 0,
          upvotedBy: p.upvotedBy || [],
          downvotedBy: p.downvotedBy || [],
          averageUpvoteNetWorth: p.averageUpvoteNetWorth || 0,
          averageDownvoteNetWorth: p.averageDownvoteNetWorth || 0,
        }));
        setMyPosts(transformedPosts);
      } else if (activeTab === 'likes') {
        const likedPosts = await apiClient.getUserLikedPosts(user.id);
        const transformedPosts: Post[] = likedPosts.map((p: any) => ({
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
          upvotes: p.upvotes || 0,
          downvotes: p.downvotes || 0,
          upvotedBy: p.upvotedBy || [],
          downvotedBy: p.downvotedBy || [],
          averageUpvoteNetWorth: p.averageUpvoteNetWorth || 0,
          averageDownvoteNetWorth: p.averageDownvoteNetWorth || 0,
        }));
        setLikedPosts(transformedPosts);
      } else if (activeTab === 'replies') {
        const replyPosts = await apiClient.getUserReplyPosts(user.id);
        const transformedPosts: Post[] = replyPosts.map((p: any) => ({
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
          upvotes: p.upvotes || 0,
          downvotes: p.downvotes || 0,
          upvotedBy: p.upvotedBy || [],
          downvotedBy: p.downvotedBy || [],
          averageUpvoteNetWorth: p.averageUpvoteNetWorth || 0,
          averageDownvoteNetWorth: p.averageDownvoteNetWorth || 0,
        }));
        setReplyPosts(transformedPosts);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkUsernameAvailability = async (username: string) => {
    if (!username.trim()) {
      setUsernameAvailable(null);
      return;
    }

    if (username === user?.username) {
      setUsernameAvailable(true);
      return;
    }

    try {
      setCheckingUsername(true);
      const result = await apiClient.checkUsernameAvailability(username.trim());
      setUsernameAvailable(result.available);
    } catch (error) {
      console.error('Error checking username:', error);
      setUsernameAvailable(false);
    } finally {
      setCheckingUsername(false);
    }
  };

  const handleSaveName = async () => {
    if (!user || !editDisplayName.trim()) return;

    try {
      setSaving(true);
      await apiClient.updateUser(user.id, {
        displayName: editDisplayName.trim(),
      });
      await refreshUser();
      setEditingName(false);
      setEditDisplayName('');
      Alert.alert('Success', 'Display name updated!');
    } catch (error) {
      Alert.alert('Error', 'Failed to update display name');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUsername = async () => {
    if (!user || !editUsername.trim() || usernameAvailable !== true) return;

    try {
      setSaving(true);
      await apiClient.updateUser(user.id, {
        username: editUsername.trim(),
      });
      setEditingUsername(false);
      setEditUsername('');
      setUsernameAvailable(null);
      // Update user state directly instead of relying on refreshUser
      // which might hang due to BTC calculations
      updateUserState({ username: editUsername.trim() });
      Alert.alert('Success', 'Username updated!');
      // Try to refresh in background, but don't block on it
      refreshUser().catch(error => console.error('Background refresh failed:', error));
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update username');
      setUsernameAvailable(false);
    } finally {
      setSaving(false);
    }
  };

  // Check availability for onboarding modal username input.
  const checkModalUsernameAvailability = async (value: string) => {
    if (!user) return;
    const trimmed = value.trim();
    if (!trimmed) {
      setModalAvailable(null);
      setModalChecking(false);
      return;
    }
    if (trimmed === user.username) {
      setModalAvailable(true);
      setModalChecking(false);
      return;
    }

    const checkValue = trimmed;

    try {
      setModalChecking(true);
      const result = await apiClient.checkUsernameAvailability(trimmed);
      if (modalUsername.trim() === checkValue) {
        setModalAvailable(result.available);
      }
    } catch (error) {
      console.error('Error checking username:', error);
      if (modalUsername.trim() === checkValue) {
        setModalAvailable(false);
      }
    } finally {
      if (modalUsername.trim() === checkValue) {
        setModalChecking(false);
      }
    }
  };

  // Update local modal username and trigger availability checks.
  const handleModalUsernameChange = (value: string) => {
    setModalUsername(value);
    checkModalUsernameAvailability(value);
  };

  // Persist the username chosen in onboarding modal.
  const handleConfirmUsername = async () => {
    if (!user) return;
    const trimmed = modalUsername.trim();
    if (!trimmed || modalAvailable !== true) {
      return;
    }

    try {
      setSavingModalUsername(true);
      console.log('Sending username update:', { username: trimmed, usernameFinalized: true });
      const response = await apiClient.updateUser(user.id, { username: trimmed, usernameFinalized: true });
      console.log('Username update response:', response);
      console.log('Current user before update:', user);
      // Update user state first to trigger modal close
      updateUserState({ username: trimmed, usernameFinalized: true });
      console.log('Called updateUserState');
      // Force close modal
      setUsernameModalVisible(false);
      console.log('Set modal visible to false');
      setSavingModalUsername(false);
      console.log('Reset saving state');
      // Show success after modal closes
      setTimeout(() => {
        Alert.alert('Success', 'Username updated!');
      }, 100);
      // Try to refresh in background, but don't block on it
      refreshUser().catch(error => console.error('Background refresh failed:', error));
    } catch (error: any) {
      console.error('Error confirming username:', error);
      setSavingModalUsername(false);
      Alert.alert('Error', error.message || 'Failed to update username');
      setModalAvailable(false);
    }
  };

  const handleLikePost = async (postId: string) => {
    if (!user) return;

    try {
      await apiClient.likePost(postId, user.id);
      const updatePosts = (posts: Post[]) =>
        posts.map((post) => {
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
        });
      setMyPosts(updatePosts);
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
              // Remove post from lists
              setMyPosts((prevPosts) => prevPosts.filter((post) => post.id !== postId));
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

  const formatNetWorth = (amount: number): string => {
    if (amount >= 1000000) {
      return `$${(amount / 1000000).toFixed(2)}M`;
    }
    if (amount >= 1000) {
      return `$${(amount / 1000).toFixed(2)}K`;
    }
    return `$${amount.toFixed(2)}`;
  };

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter username and password');
      return;
    }

    try {
      setAuthenticating(true);
      await login(username.trim(), password.trim());
      Alert.alert('Success', 'Logged in successfully!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Login failed');
    } finally {
      setAuthenticating(false);
    }
  };

  const handleSignup = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter username and password');
      return;
    }

    try {
      setAuthenticating(true);
      await signup(username.trim(), password.trim(), displayName.trim() || undefined);
      Alert.alert('Success', 'Account created successfully!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Signup failed');
    } finally {
      setAuthenticating(false);
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setAuthenticating(true);
      const appleUser = await signInWithApple();
      if (appleUser) {
        // For now, show a message - backend integration needed
        Alert.alert('Info', 'Apple Sign In - backend integration needed');
      }
    } catch (error: any) {
      if (error.code !== 'ERR_CANCELED') {
        Alert.alert('Error', error.message || 'Apple Sign In failed');
      }
    } finally {
      setAuthenticating(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setAuthenticating(true);
      await loginWithGoogle();
      Alert.alert('Success', 'Logged in with Google successfully!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Google Sign In failed');
    } finally {
      setAuthenticating(false);
    }
  };

  const getCurrentPosts = () => {
    if (activeTab === 'posts') return myPosts;
    if (activeTab === 'likes') return likedPosts;
    return replyPosts;
  };

  const handlePickImage = async () => {
    if (!user) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setUploadingAvatar(true);
        const response = await apiClient.uploadAvatar(user.id, result.assets[0].uri);

        // Update user immediately with the response data
        if (response.user) {
          await refreshUser();
        } else {
          // Fallback: refresh from server
          await refreshUser();
        }

        Alert.alert('Success', 'Profile picture updated!');
      }
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      Alert.alert('Error', error.message || 'Failed to upload profile picture');
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (!user) {
    return (
      <KeyboardAvoidingView
        style={[styles.authScreen, { backgroundColor: theme.colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.authInner}>
          <View style={styles.loginContainer}>
            <View style={styles.logoContainer}>
              <View style={[styles.logoCircle, { borderColor: '#00ba7c' }]}>
                <Text style={[styles.logoText, { color: '#00ba7c' }]}>$</Text>
              </View>
            </View>
            <Text style={[styles.welcomeText, { color: theme.colors.text }]}>
              {isLoginMode ? 'Welcome back' : 'Join Stackd'}
            </Text>
            <Text style={[styles.subtitleText, { color: theme.colors.textSecondary }]}>
              {isLoginMode ? 'Sign in to continue building your net worth.' : 'The social network for building wealth.'}
            </Text>

            {/* Login/Signup Form */}
            <View style={styles.formContainer}>
              {!isLoginMode && (
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={[styles.input, {
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surface,
                      color: theme.colors.text,
                    }]}
                    placeholder="Display Name"
                    value={displayName}
                    onChangeText={setDisplayName}
                    placeholderTextColor={theme.colors.textSecondary}
                  />
                </View>
              )}
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[styles.input, {
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    color: theme.colors.text,
                  }]}
                  placeholder="Username"
                  value={username}
                  onChangeText={setUsername}
                  placeholderTextColor={theme.colors.textSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[styles.input, {
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    color: theme.colors.text,
                  }]}
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholderTextColor={theme.colors.textSecondary}
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: '#00ba7c' }]}
                onPress={isLoginMode ? handleLogin : handleSignup}
                disabled={authenticating || !username.trim() || !password.trim()}
              >
                {authenticating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {isLoginMode ? 'Sign In' : 'Create Account'}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setIsLoginMode(!isLoginMode)}
                style={styles.switchModeButton}
              >
                <Text style={[styles.switchModeText, { color: theme.colors.textSecondary }]}>
                  {isLoginMode ? "New to Stackd? " : 'Already have an account? '}
                  <Text style={{ color: '#00ba7c', fontWeight: '600' }}>
                    {isLoginMode ? 'Sign up' : 'Sign in'}
                  </Text>
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.ssoFooter, { borderTopColor: theme.colors.border, backgroundColor: theme.colors.background }]}>
            <View style={styles.dividerContainer}>
              <View style={[styles.dividerLine, { backgroundColor: theme.colors.border }]} />
              <Text style={[styles.dividerText, { color: theme.colors.textSecondary, backgroundColor: theme.colors.background }]}>OR</Text>
              <View style={[styles.dividerLine, { backgroundColor: theme.colors.border }]} />
            </View>

            {Platform.OS === 'ios' && (
              <TouchableOpacity
                style={[styles.ssoButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                onPress={handleAppleSignIn}
                disabled={authenticating}
              >
                <Ionicons name="logo-apple" size={20} color={theme.colors.text} />
                <Text style={[styles.ssoButtonText, { color: theme.colors.text }]}>Continue with Apple</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.ssoButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, marginBottom: 0 }]}
              onPress={handleGoogleSignIn}
              disabled={authenticating}
            >
              <Ionicons name="logo-google" size={20} color={theme.colors.text} />
              <Text style={[styles.ssoButtonText, { color: theme.colors.text }]}>Continue with Google</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  const currentPosts = getCurrentPosts();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Modal
        visible={usernameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.usernameModalBackdrop}>
          <View style={[styles.usernameModalCard, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.usernameModalTitle, { color: theme.colors.text }]}>Choose your handle</Text>
            <Text style={[styles.usernameModalSubtitle, { color: theme.colors.textSecondary }]}>Pick a unique username to show in the feed.</Text>
            <TextInput
              style={[styles.usernameModalInput, {
                borderColor: modalAvailable === false ? theme.colors.error : theme.colors.inputBorder,
                backgroundColor: theme.colors.inputBackground,
                color: theme.colors.text,
              }]}
              value={modalUsername}
              onChangeText={handleModalUsernameChange}
              placeholder="username"
              placeholderTextColor={theme.colors.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={32}
            />
            <View style={styles.usernameModalStatusRow}>
              {modalChecking ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : modalAvailable === true ? (
                <Text style={[styles.usernameModalStatus, { color: '#00ba7c' }]}>Looks good!</Text>
              ) : modalAvailable === false ? (
                <Text style={[styles.usernameModalStatus, { color: theme.colors.error }]}>Username already taken</Text>
              ) : (
                <Text style={[styles.usernameModalStatus, { color: theme.colors.textSecondary }]}>Use letters, numbers, or underscores.</Text>
              )}
            </View>
            <TouchableOpacity
              style={[styles.usernameModalButton, { backgroundColor: theme.colors.primary }, (modalAvailable !== true || savingModalUsername) && { opacity: 0.5 }]}
              onPress={handleConfirmUsername}
              disabled={modalAvailable !== true || savingModalUsername}
            >
              {savingModalUsername ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.usernameModalButtonText}>Save Username</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Compact Profile Header */}
      <View style={[styles.profileHeader, { borderBottomColor: theme.colors.border }]}>
        <View style={styles.profileTop}>
          <TouchableOpacity
            onPress={handlePickImage}
            disabled={uploadingAvatar}
            style={styles.avatarContainer}
          >
            {uploadingAvatar ? (
              <View style={[styles.avatar, { backgroundColor: '#888' }]}>
                <ActivityIndicator color="#fff" size="small" />
              </View>
            ) : user.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: '#888' }]}>
                <Ionicons name="person" size={24} color="#fff" />
              </View>
            )}
            <View style={[styles.avatarEditBadge, { backgroundColor: theme.colors.primary }]}>
              <Ionicons name="camera" size={12} color="#fff" />
            </View>
          </TouchableOpacity>
          <View style={styles.profileInfo}>
            {editingName ? (
              <View style={styles.editRow}>
                <TextInput
                  style={[styles.editInput, {
                    borderColor: theme.colors.inputBorder,
                    backgroundColor: theme.colors.inputBackground,
                    color: theme.colors.text
                  }]}
                  value={editDisplayName}
                  onChangeText={setEditDisplayName}
                  placeholder="Display Name"
                  placeholderTextColor={theme.colors.placeholder}
                  autoFocus
                />
                <TouchableOpacity
                  onPress={handleSaveName}
                  style={[styles.editSaveButton, { backgroundColor: theme.colors.primary }]}
                  disabled={saving || !editDisplayName.trim()}
                >
                  {saving ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.editSaveText}>Save</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setEditingName(false);
                    setEditDisplayName('');
                  }}
                >
                  <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => {
                setEditingName(true);
                setEditDisplayName(user.displayName);
              }}>
                <Text style={[styles.displayName, { color: theme.colors.text }]}>
                  {user.displayName}
                  <Ionicons name="pencil" size={12} color={theme.colors.textSecondary} style={{ marginLeft: 4 }} />
                </Text>
              </TouchableOpacity>
            )}
            {editingUsername ? (
              <View style={styles.editRow}>
                <TextInput
                  style={[styles.editInput, {
                    borderColor: usernameAvailable === false
                      ? theme.colors.error
                      : usernameAvailable === true
                      ? '#00ba7c'
                      : theme.colors.inputBorder,
                    backgroundColor: theme.colors.inputBackground,
                    color: theme.colors.text
                  }]}
                  value={editUsername}
                  onChangeText={(text) => {
                    setEditUsername(text);
                    checkUsernameAvailability(text);
                  }}
                  placeholder="Username"
                  placeholderTextColor={theme.colors.placeholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                />
                {usernameAvailable === true && (
                  <TouchableOpacity
                    onPress={handleSaveUsername}
                    style={[styles.editSaveButton, { backgroundColor: theme.colors.primary }]}
                    disabled={saving}
                  >
                    {saving ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={styles.editSaveText}>Save</Text>
                    )}
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => {
                    setEditingUsername(false);
                    setEditUsername('');
                    setUsernameAvailable(null);
                  }}
                >
                  <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => {
                setEditingUsername(true);
                setEditUsername(user.username);
              }}>
                <Text style={[styles.username, { color: theme.colors.textSecondary }]}>
                  @{user.username}
                  <Ionicons name="pencil" size={10} color={theme.colors.textSecondary} style={{ marginLeft: 4 }} />
                </Text>
              </TouchableOpacity>
            )}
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
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      ) : currentPosts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
            {activeTab === 'posts' && "You haven't posted anything yet"}
            {activeTab === 'likes' && "You haven't liked anything yet"}
            {activeTab === 'replies' && "You haven't replied to anything yet"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={currentPosts}
          renderItem={({ item }) => (
            <View>
              {item.isRepost && (
                <View style={[styles.repostIndicator, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
                  <Ionicons name="repeat" size={14} color={theme.colors.primary} />
                  <Text style={[styles.repostIndicatorText, { color: theme.colors.textSecondary }]}>
                    You reposted this
                  </Text>
                </View>
              )}
              <PostCard
                post={item}
                onLike={handleLikePost}
                onPress={handlePostPress}
                onUserPress={(userId) => navigation.navigate('UserProfile' as never, { userId } as never)}
                onDelete={handleDelete}
              />
            </View>
          )}
          keyExtractor={(item) => item.id}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  authScreen: {
    flex: 1,
  },
  authInner: {
    flex: 1,
    justifyContent: 'space-between',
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
    alignItems: 'flex-start',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#888',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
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
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  editInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    fontSize: 14,
  },
  editSaveButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  editSaveText: {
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
  loginContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 32,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoText: {
    fontSize: 48,
    fontWeight: 'bold',
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 32,
  },
  formContainer: {
    marginBottom: 24,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 12,
  },
  primaryButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  switchModeButton: {
    padding: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  switchModeText: {
    fontSize: 14,
  },
  ssoFooter: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 24,
    borderTopWidth: 1,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    paddingHorizontal: 12,
    fontSize: 12,
  },
  ssoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 12,
  },
  ssoButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  repostIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
  repostIndicatorText: {
    fontSize: 12,
    fontWeight: '500',
  },
  usernameModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  usernameModalCard: {
    width: '100%',
    borderRadius: 16,
    padding: 24,
    gap: 16,
  },
  usernameModalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  usernameModalSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  usernameModalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  usernameModalStatusRow: {
    minHeight: 20,
  },
  usernameModalStatus: {
    fontSize: 13,
  },
  usernameModalButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  usernameModalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
