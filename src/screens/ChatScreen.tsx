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
} from 'react-native';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Message, User } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useUnreadCount } from '../contexts/UnreadCountContext';
import { apiClient } from '../utils/api';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';
import Avatar from '../components/Avatar';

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
  const flatListRef = React.useRef<FlatList>(null);

  useEffect(() => {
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
    if (!user || !messageText.trim()) return;

    try {
      setSending(true);
      const message = await apiClient.sendMessage(
        user.id,
        otherUserId,
        messageText.trim(),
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
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0} // Adjusted offset since we have a custom header now
    >
      <TopOverlay height={TOP_INSET} />

      {/* Custom Chat Header */}
      <View style={[styles.header, { height: TOP_INSET + 50, paddingTop: TOP_INSET, borderBottomColor: theme.colors.border }]}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerButtonLeft}
          >
            <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
             {otherUser ? (
                <>
                  <Text style={[styles.headerTitleText, { color: theme.colors.text }]}>
                    {otherUser.displayName || otherUser.username}
                  </Text>
                  {otherUser.cryptoVerified && (
                    <Text style={{ fontSize: 10, color: '#00ba7c', fontWeight: 'bold' }}>VERIFIED</Text>
                  )}
                </>
             ) : (
               <Text style={[styles.headerTitleText, { color: theme.colors.text }]}>Chat</Text>
             )}
          </View>

          {/* Right Spacer */}
          <View style={styles.headerButtonRight} />
        </View>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.messagesList,
          { paddingTop: TOP_INSET + 60, paddingBottom: 20 },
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
              style={[
                styles.messageContainer,
                isSent ? styles.sentMessage : styles.receivedMessage
              ]}
              onLongPress={() => handleReaction(item.id)}
              activeOpacity={0.8}
            >
              <View style={styles.avatarContainer}>
                {!isSent && <Avatar user={otherUser} size={16} style={{ marginRight: 8 }} />}
                <View style={[
                  styles.messageBubble,
                  {
                    backgroundColor: isSent ? theme.colors.primary : theme.colors.surface,
                    borderBottomRightRadius: isSent ? 4 : 20,
                    borderBottomLeftRadius: isSent ? 20 : 4,
                  }
                ]}>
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
                      <View style={[styles.reactionsContainer, { backgroundColor: isSent ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.05)' }]}>
                        {item.reactions.map((reaction: string, index: number) => (
                          <Text key={index} style={styles.reactionEmoji}>{reaction}</Text>
                        ))}
                      </View>
                    )}
                    <Text style={[
                      styles.messageTime,
                      {
                        color: isSent ? 'rgba(255,255,255,0.7)' : theme.colors.textSecondary,
                      }
                    ]}>
                      {formatTime(item.createdAt)}
                    </Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />
      <View style={[styles.inputContainer, { borderTopColor: theme.colors.border }]}>
        <View style={styles.inputRow}>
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
              (!messageText.trim() || sending) && { opacity: 0.5 }
            ]}
            disabled={!messageText.trim() || sending}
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
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    borderBottomWidth: 1,
    justifyContent: 'center',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 50,
    paddingHorizontal: 16,
  },
  headerButtonLeft: {
    width: 40,
    alignItems: 'flex-start',
  },
  headerButtonRight: {
    width: 40,
    alignItems: 'flex-end',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitleText: {
    fontSize: 17,
    fontWeight: '600',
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
  avatarContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  sentMessage: {
    alignItems: 'flex-end',
  },
  receivedMessage: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '75%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    minWidth: 60,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 4,
  },
  messageTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 2,
    gap: 6,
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
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 10,
  },
  reactionEmoji: {
    fontSize: 12,
    marginRight: 2,
  },
  inputContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 16,
    borderTopWidth: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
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

