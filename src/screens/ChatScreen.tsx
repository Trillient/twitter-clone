import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Message, User } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useUnreadCount } from '../contexts/UnreadCountContext';
import { apiClient } from '../utils/api';

export default function ChatScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { refreshUnreadCount } = useUnreadCount();
  const route = useRoute();
  const navigation = useNavigation();
  const { otherUserId } = route.params as { otherUserId: string };

  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [otherUser, setOtherUser] = useState<User | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedImageType, setSelectedImageType] = useState<string | null>(null);
  const flatListRef = React.useRef<FlatList>(null);

  useEffect(() => {
    // Request permissions for image picker
    (async () => {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to send photos!');
        }
      }
    })();
  }, []);

  const loadOtherUser = useCallback(async () => {
    if (!otherUserId) return;
    try {
      const userData = await apiClient.getUser(otherUserId);
      setOtherUser({
        id: userData.id,
        username: userData.username,
        displayName: userData.display_name,
        avatar: userData.avatar,
        netWorth: parseFloat(userData.net_worth),
        cryptoVerified: Boolean(userData.crypto_verified),
        btcAddress: userData.btc_address,
      });
    } catch (error) {
      console.error('Error loading other user:', error);
      Alert.alert('Error', 'Failed to load user profile');
    }
  }, [otherUserId]);

  const loadMessages = useCallback(async () => {
    if (!user || !otherUserId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const messagesData = await apiClient.getMessages(user.id, otherUserId);
      const transformedMessages: Message[] = messagesData.map((m: any) => ({
        id: m.id,
        senderId: m.senderId,
        receiverId: m.receiverId,
        content: m.content,
        createdAt: new Date(m.createdAt),
        seen: m.seen,
        sender: m.sender,
        reactions: m.reactions || [],
        imageUrl: m.imageUrl || null,
      }));
      setMessages(transformedMessages);
      // Refresh unread count after loading messages (messages are marked as seen on backend)
      refreshUnreadCount();
      // Scroll to bottom to show latest message
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 100);
    } catch (error) {
      console.error('Error loading messages:', error);
      Alert.alert('Error', 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [user, otherUserId]);

  useEffect(() => {
    loadOtherUser();
  }, [loadOtherUser]);

  useEffect(() => {
    if (user && otherUserId) {
      loadMessages();
    } else if (!user) {
      // If user is not available, set loading to false to show empty state
      setLoading(false);
    }
  }, [user, otherUserId, loadMessages]);

  useEffect(() => {
    // Update header title when otherUser changes
    navigation.setOptions({
      headerTitle: otherUser ? `${otherUser.displayName}` : 'Chat',
    });
  }, [otherUser, navigation]);

  // Refresh unread count when screen is focused (e.g., when navigating back)
  useFocusEffect(
    React.useCallback(() => {
      if (user && otherUserId) {
        refreshUnreadCount();
      }
    }, [user, otherUserId, refreshUnreadCount])
  );

  const handleSend = async () => {
    if (!user || (!messageText.trim() && !selectedImage)) return;

    try {
      setSending(true);
      const message = await apiClient.sendMessage(
        user.id,
        otherUserId,
        messageText.trim(),
        selectedImage || undefined,
        selectedImageType || undefined
      );
      const newMessage: Message = {
        id: message.id,
        senderId: message.senderId,
        receiverId: message.receiverId,
        content: message.content,
        createdAt: new Date(message.createdAt),
        seen: message.seen,
        sender: message.sender,
        reactions: message.reactions || [],
        imageUrl: message.imageUrl || null,
      };
      setMessages([...messages, newMessage]);
      setMessageText('');
      setSelectedImage(null);
      setSelectedImageType(null);
      // Scroll to bottom after sending
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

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
        setSelectedImageType(result.assets[0].mimeType || 'image/jpeg');
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleReaction = async (messageId: string) => {
    if (!user) return;

    Alert.alert(
      'Add Reaction',
      'Choose an emoji',
      [
        { text: '👍', onPress: () => addReaction(messageId, '👍') },
        { text: '❤️', onPress: () => addReaction(messageId, '❤️') },
        { text: '😂', onPress: () => addReaction(messageId, '😂') },
        { text: '😮', onPress: () => addReaction(messageId, '😮') },
        { text: '😢', onPress: () => addReaction(messageId, '😢') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const addReaction = async (messageId: string, emoji: string) => {
    if (!user) return;
    try {
      const result = await apiClient.reactToMessage(messageId, user.id, emoji);
      // Update local state - toggle reaction
      setMessages(prevMessages =>
        prevMessages.map(msg => {
          if (msg.id === messageId) {
            const currentReactions = msg.reactions || [];
            if (result.added) {
              // Add reaction
              return {
                ...msg,
                reactions: [...currentReactions, emoji],
              };
            } else {
              // Remove reaction
              return {
                ...msg,
                reactions: currentReactions.filter((r: string) => r !== emoji),
              };
            }
          }
          return msg;
        })
      );
    } catch (error) {
      console.error('Error adding reaction:', error);
    }
  };

  const formatTime = (date: Date): string => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'now';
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
        <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
          Please sign in to view messages
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* User Profile Header */}
      {otherUser && (
        <View style={[styles.profileHeader, { borderBottomColor: theme.colors.border }]}>
          {otherUser.avatar ? (
            <Image source={{ uri: otherUser.avatar }} style={styles.profileAvatar} />
          ) : (
            <View style={[styles.profileAvatar, { backgroundColor: '#888' }]}>
              <Ionicons name="person" size={24} color="#fff" />
            </View>
          )}
          <View style={styles.profileInfo}>
            <View style={styles.profileHeaderRow}>
              <Text style={[styles.profileName, { color: theme.colors.text }]}>
                {otherUser.displayName}
              </Text>
              {otherUser.cryptoVerified && (
                <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                  <Text style={styles.verifiedText}>₿</Text>
                </View>
              )}
            </View>
            <Text style={[styles.profileUsername, { color: theme.colors.textSecondary }]}>
              @{otherUser.username}
            </Text>
          </View>
        </View>
      )}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.messagesList,
          messages.length === 0 && styles.emptyMessagesList
        ]}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
              No messages yet. Start the conversation!
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isSent = item.senderId === user?.id;
          return (
            <TouchableOpacity
              style={[styles.messageContainer, isSent ? styles.sentMessage : styles.receivedMessage]}
              onLongPress={() => handleReaction(item.id)}
              activeOpacity={0.7}
            >
              <View style={[
                styles.messageBubble,
                item.imageUrl && styles.messageBubbleWithImage,
                { backgroundColor: isSent ? theme.colors.primary : theme.colors.surface }
              ]}>
                {item.imageUrl && (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.messageImage}
                    resizeMode="cover"
                  />
                )}
                {item.content && (
                  <Text style={[styles.messageText, { color: isSent ? '#fff' : theme.colors.text }]}>
                    {item.content}
                  </Text>
                )}
                <View style={[
                  styles.messageTimeContainer,
                  isSent ? styles.messageTimeRight : styles.messageTimeLeft
                ]}>
                  {item.reactions && item.reactions.length > 0 && (
                    <View style={styles.reactionsContainer}>
                      {item.reactions.map((reaction: string, index: number) => (
                        <Text key={index} style={styles.reactionEmoji}>{reaction}</Text>
                      ))}
                    </View>
                  )}
                  <Text style={[
                    styles.messageTime,
                    {
                      color: isSent ? '#fff' : theme.colors.textSecondary,
                      opacity: 0.7
                    }
                  ]}>
                    {formatTime(item.createdAt)}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />
      <View style={[styles.inputContainer, { borderTopColor: theme.colors.border }]}>
        {selectedImage && (
          <View style={styles.selectedImageContainer}>
            <Image source={{ uri: selectedImage }} style={styles.selectedImagePreview} />
            <TouchableOpacity
              onPress={() => {
                setSelectedImage(null);
                setSelectedImageType(null);
              }}
              style={styles.removeImageButton}
            >
              <Ionicons name="close-circle" size={24} color={theme.colors.error || '#ff4444'} />
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.inputRow}>
          <TouchableOpacity
            onPress={handlePickImage}
            style={[styles.attachButton, { backgroundColor: theme.colors.surface }]}
          >
            <Ionicons name="image-outline" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
          <TextInput
            style={[styles.input, {
              borderColor: theme.colors.inputBorder,
              backgroundColor: theme.colors.inputBackground,
              color: theme.colors.text
            }]}
            placeholder="Type a message..."
            value={messageText}
            onChangeText={setMessageText}
            placeholderTextColor={theme.colors.placeholder}
            multiline
          />
          <TouchableOpacity
            onPress={handleSend}
            style={[
              styles.sendButton,
              { backgroundColor: theme.colors.primary },
              ((!messageText.trim() && !selectedImage) || sending) && { opacity: 0.5 }
            ]}
            disabled={(!messageText.trim() && !selectedImage) || sending}
          >
            {sending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Ionicons name="send" size={20} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  profileHeader: {
    flexDirection: 'row',
    padding: 12,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '600',
    marginRight: 4,
  },
  verifiedBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  profileUsername: {
    fontSize: 14,
  },
  messagesList: {
    padding: 16,
    flexGrow: 1,
  },
  emptyMessagesList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
  },
  messageContainer: {
    marginBottom: 12,
  },
  sentMessage: {
    alignItems: 'flex-end',
  },
  receivedMessage: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '70%',
    padding: 12,
    borderRadius: 16,
    minWidth: 50,
  },
  messageBubbleWithImage: {
    maxWidth: '85%',
    padding: 8,
    minWidth: 280,
  },
  messageText: {
    fontSize: 16,
    marginBottom: 4,
  },
  messageImage: {
    width: 280,
    height: 280,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
    marginBottom: 8,
  },
  messageTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  messageTimeLeft: {
    justifyContent: 'flex-start',
  },
  messageTimeRight: {
    justifyContent: 'flex-end',
  },
  messageTime: {
    fontSize: 12,
  },
  reactionsContainer: {
    flexDirection: 'row',
    marginRight: 4,
  },
  reactionEmoji: {
    fontSize: 14,
    marginRight: 2,
  },
  inputContainer: {
    padding: 16,
    borderTopWidth: 1,
  },
  selectedImageContainer: {
    position: 'relative',
    marginBottom: 12,
    alignSelf: 'flex-start',
  },
  selectedImagePreview: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  attachButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    maxHeight: 100,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

