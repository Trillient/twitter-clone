import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { User, Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import PostCard from '../components/PostCard';

export default function AccountScreen() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, loading, login, signup, loginWithGoogle, logout, refreshUser } = useAuth();
  const navigation = useNavigation();
  const [isSignup, setIsSignup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [btcAddress, setBtcAddress] = useState('');
  const [showBtcInput, setShowBtcInput] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editingUsername, setEditingUsername] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);

  const handleAuth = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (isSignup && password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    try {
      setAuthLoading(true);
      if (isSignup) {
        await signup(username, password, displayName || username);
        Alert.alert('Success', 'Account created successfully!');
      } else {
        await login(username, password);
      }
      setUsername('');
      setPassword('');
      setDisplayName('');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  const handleVerifyBTC = async () => {
    if (btcAddress.trim() && user) {
      try {
        await apiClient.updateUser(user.id, {
          btcAddress: btcAddress.trim(),
          cryptoVerified: true,
        });
        await refreshUser();
        setShowBtcInput(false);
        setBtcAddress('');
        Alert.alert('Success', 'BTC address saved. Send BTC to verify.');
      } catch (error) {
        Alert.alert('Error', 'Failed to save BTC address');
      }
    }
  };

  useEffect(() => {
    if (user) {
      loadMyPosts();
    }
  }, [user]);

  const loadMyPosts = async () => {
    if (!user) return;
    try {
      setLoadingPosts(true);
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
        cryptoVerified: p.cryptoVerified,
      }));
      setMyPosts(transformedPosts);
    } catch (error) {
      console.error('Error loading my posts:', error);
    } finally {
      setLoadingPosts(false);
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
      const result = await apiClient.updateUser(user.id, {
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
      const result = await apiClient.updateUser(user.id, {
        username: editUsername.trim(),
      });
      await refreshUser();
      setEditingUsername(false);
      setEditUsername('');
      setUsernameAvailable(null);
      Alert.alert('Success', 'Username updated!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update username');
      setUsernameAvailable(false);
    } finally {
      setSaving(false);
    }
  };

  const handleLikePost = async (postId: string) => {
    if (!user) return;

    try {
      await apiClient.likePost(postId, user.id);
      setMyPosts((prevPosts) =>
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

  const handleDM = () => {
    navigation.navigate('Conversations' as never);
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
        <ScrollView contentContainerStyle={styles.loginContainer}>
          <Text style={[styles.loginTitle, { color: theme.colors.text }]}>
            {isSignup ? 'Sign up for Stackd' : 'Sign in to Stackd'}
          </Text>

          {isSignup && (
            <TextInput
              style={[styles.input, {
                borderColor: theme.colors.inputBorder,
                backgroundColor: theme.colors.inputBackground,
                color: theme.colors.text
              }]}
              placeholder="Display Name (optional)"
              value={displayName}
              onChangeText={setDisplayName}
              placeholderTextColor={theme.colors.placeholder}
              autoCapitalize="words"
            />
          )}

          <TextInput
            style={[styles.input, {
              borderColor: theme.colors.inputBorder,
              backgroundColor: theme.colors.inputBackground,
              color: theme.colors.text
            }]}
            placeholder="Username"
            value={username}
            onChangeText={setUsername}
            placeholderTextColor={theme.colors.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TextInput
            style={[styles.input, {
              borderColor: theme.colors.inputBorder,
              backgroundColor: theme.colors.inputBackground,
              color: theme.colors.text
            }]}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            placeholderTextColor={theme.colors.placeholder}
            secureTextEntry
            autoCapitalize="none"
          />

          <TouchableOpacity
            style={[styles.authButton, { backgroundColor: theme.colors.primary }]}
            onPress={handleAuth}
            disabled={authLoading}
          >
            {authLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.authButtonText}>
                {isSignup ? 'Sign Up' : 'Sign In'}
              </Text>
            )}
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
            <Text style={[styles.dividerText, { color: theme.colors.textSecondary }]}>OR</Text>
            <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
          </View>

          <TouchableOpacity
            style={[styles.googleButton, { backgroundColor: '#fff', borderColor: theme.colors.border }]}
            onPress={async () => {
              try {
                setAuthLoading(true);
                await loginWithGoogle();
              } catch (error: any) {
                Alert.alert('Error', error.message || 'Google sign-in failed');
              } finally {
                setAuthLoading(false);
              }
            }}
            disabled={authLoading}
          >
            {authLoading ? (
              <ActivityIndicator color="#4285F4" />
            ) : (
              <>
                <Text style={styles.googleIcon}>G</Text>
                <Text style={styles.googleButtonText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setIsSignup(!isSignup);
              setUsername('');
              setPassword('');
              setDisplayName('');
            }}
            style={styles.switchAuth}
          >
            <Text style={[styles.switchAuthText, { color: theme.colors.textSecondary }]}>
              {isSignup
                ? 'Already have an account? Sign in'
                : "Don't have an account? Sign up"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.profileHeader, { borderBottomColor: theme.colors.border }]}>
        <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
          <Text style={styles.avatarText}>
            {user.displayName.charAt(0).toUpperCase()}
          </Text>
        </View>
        {editingName ? (
          <View style={styles.editContainer}>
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
            <View style={styles.editActions}>
              <TouchableOpacity
                onPress={() => {
                  setEditingName(false);
                  setEditDisplayName('');
                }}
                style={styles.editCancelButton}
              >
                <Text style={[styles.editCancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveName}
                style={[styles.editSaveButton, { backgroundColor: theme.colors.primary }]}
                disabled={saving || !editDisplayName.trim()}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.editSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity onPress={() => {
            setEditingName(true);
            setEditDisplayName(user.displayName);
          }}>
            <Text style={[styles.displayName, { color: theme.colors.text }]}>
              {user.displayName} <Ionicons name="pencil" size={16} color={theme.colors.textSecondary} />
            </Text>
          </TouchableOpacity>
        )}
        {editingUsername ? (
          <View style={styles.editContainer}>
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
            {checkingUsername ? (
              <Text style={[styles.usernameHint, { color: theme.colors.textSecondary }]}>Checking...</Text>
            ) : usernameAvailable === false ? (
              <Text style={[styles.usernameHint, { color: theme.colors.error }]}>Username not available</Text>
            ) : usernameAvailable === true ? (
              <Text style={[styles.usernameHint, { color: '#00ba7c' }]}>Username available</Text>
            ) : null}
            <View style={styles.editActions}>
              <TouchableOpacity
                onPress={() => {
                  setEditingUsername(false);
                  setEditUsername('');
                  setUsernameAvailable(null);
                }}
                style={styles.editCancelButton}
              >
                <Text style={[styles.editCancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveUsername}
                style={[
                  styles.editSaveButton,
                  { backgroundColor: theme.colors.primary },
                  usernameAvailable !== true && { opacity: 0.5 }
                ]}
                disabled={saving || usernameAvailable !== true}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.editSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity onPress={() => {
            setEditingUsername(true);
            setEditUsername(user.username);
          }}>
            <Text style={[styles.username, { color: theme.colors.textSecondary }]}>
              @{user.username} <Ionicons name="pencil" size={14} color={theme.colors.textSecondary} />
            </Text>
          </TouchableOpacity>
        )}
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
      </View>

      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Crypto Verification</Text>
        {!user.cryptoVerified ? (
          <>
            {showBtcInput ? (
              <View style={styles.btcInputContainer}>
                <TextInput
                  style={[styles.btcInput, {
                    borderColor: theme.colors.inputBorder,
                    backgroundColor: theme.colors.inputBackground,
                    color: theme.colors.text
                  }]}
                  placeholder="Enter BTC address"
                  value={btcAddress}
                  onChangeText={setBtcAddress}
                  placeholderTextColor={theme.colors.placeholder}
                />
                <View style={styles.btcActions}>
                  <TouchableOpacity
                    onPress={() => {
                      setShowBtcInput(false);
                      setBtcAddress('');
                    }}
                    style={styles.cancelButton}
                  >
                    <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleVerifyBTC}
                    style={[styles.verifyButton, { backgroundColor: theme.colors.primary }]}
                  >
                    <Text style={styles.verifyButtonText}>Save</Text>
                  </TouchableOpacity>
                </View>
                <Text style={[styles.btcHint, { color: theme.colors.textSecondary }]}>
                  Send BTC to this address to verify your account
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.verifyButton, { backgroundColor: theme.colors.primary }]}
                onPress={() => setShowBtcInput(true)}
              >
                <Text style={styles.verifyButtonText}>Link BTC Address</Text>
              </TouchableOpacity>
            )}
          </>
        ) : (
          <View style={styles.verifiedContainer}>
            <Text style={[styles.verifiedInfo, { color: theme.colors.text }]}>
              BTC Address: {user.btcAddress}
            </Text>
            <Text style={[styles.verifiedHint, { color: theme.colors.textSecondary }]}>
              Send BTC to verify your account
            </Text>
          </View>
        )}
      </View>

      {/* Theme Toggle */}
      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Appearance</Text>
        <TouchableOpacity
          style={[styles.themeToggle, { borderColor: theme.colors.border }]}
          onPress={toggleTheme}
        >
          <View style={styles.themeToggleContent}>
            <Ionicons 
              name={isDark ? 'moon' : 'sunny'} 
              size={20} 
              color={theme.colors.text} 
            />
            <Text style={[styles.themeToggleText, { color: theme.colors.text }]}>
              {isDark ? 'Dark Mode' : 'Light Mode'}
            </Text>
          </View>
          <Ionicons 
            name="chevron-forward" 
            size={20} 
            color={theme.colors.textSecondary} 
          />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Messages</Text>
        <TouchableOpacity
          style={[styles.themeToggle, { borderColor: theme.colors.border }]}
          onPress={handleDM}
        >
          <View style={styles.themeToggleContent}>
            <Ionicons 
              name="mail-outline" 
              size={20} 
              color={theme.colors.text} 
            />
            <Text style={[styles.themeToggleText, { color: theme.colors.text }]}>
              Direct Messages
            </Text>
          </View>
          <Ionicons 
            name="chevron-forward" 
            size={20} 
            color={theme.colors.textSecondary} 
          />
        </TouchableOpacity>
      </View>

      {/* Theme Toggle */}
      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Appearance</Text>
        <TouchableOpacity
          style={[styles.themeToggle, { borderColor: theme.colors.border }]}
          onPress={toggleTheme}
        >
          <View style={styles.themeToggleContent}>
            <Ionicons 
              name={isDark ? 'moon' : 'sunny'} 
              size={20} 
              color={theme.colors.text} 
            />
            <Text style={[styles.themeToggleText, { color: theme.colors.text }]}>
              {isDark ? 'Dark Mode' : 'Light Mode'}
            </Text>
          </View>
          <Ionicons 
            name="chevron-forward" 
            size={20} 
            color={theme.colors.textSecondary} 
          />
        </TouchableOpacity>
      </View>

      {/* My Posts */}
      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>My Posts</Text>
        {loadingPosts ? (
          <ActivityIndicator size="small" color={theme.colors.primary} style={styles.loadingPosts} />
        ) : myPosts.length === 0 ? (
          <Text style={[styles.noPostsText, { color: theme.colors.textSecondary }]}>
            You haven't posted anything yet
          </Text>
        ) : (
          <FlatList
            data={myPosts}
            renderItem={({ item }) => (
              <PostCard post={item} onLike={handleLikePost} onPress={handlePostPress} onUserPress={(userId) => navigation.navigate('UserProfile' as never, { userId } as never)} />
            )}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
          />
        )}
      </View>

      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity
          style={[styles.logoutButton, { borderColor: theme.colors.border }]}
          onPress={handleLogout}
        >
          <Text style={[styles.logoutText, { color: theme.colors.error }]}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loginContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 32,
  },
  loginTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 32,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  authButton: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  authButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  switchAuth: {
    marginTop: 24,
    alignItems: 'center',
  },
  switchAuthText: {
    fontSize: 14,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 16,
    fontSize: 14,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  googleIcon: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4285F4',
    marginRight: 12,
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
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
  },
  verifiedText: {
    color: '#fff',
    fontSize: 14,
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
  btcInputContainer: {
    marginTop: 8,
  },
  btcInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  btcActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginBottom: 8,
  },
  cancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  cancelText: {
    fontSize: 16,
  },
  verifyButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: 'center',
  },
  verifyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  btcHint: {
    fontSize: 14,
    marginTop: 8,
  },
  verifiedContainer: {
    marginTop: 8,
  },
  verifiedInfo: {
    fontSize: 14,
    marginBottom: 4,
  },
  verifiedHint: {
    fontSize: 12,
  },
  logoutButton: {
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
  },
  editContainer: {
    width: '100%',
    marginTop: 8,
  },
  editInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 8,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  editCancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  editCancelText: {
    fontSize: 16,
  },
  editSaveButton: {
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  editSaveText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  usernameHint: {
    fontSize: 12,
    marginBottom: 8,
    marginLeft: 4,
  },
  themeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderWidth: 1,
    borderRadius: 8,
    marginTop: 8,
  },
  themeToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  themeToggleText: {
    fontSize: 16,
  },
  loadingPosts: {
    marginVertical: 20,
  },
  noPostsText: {
    textAlign: 'center',
    marginVertical: 20,
    fontSize: 14,
  },
});