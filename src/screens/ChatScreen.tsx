import React, { useState, useEffect } from 'react';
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
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Message, User } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';

export default function ChatScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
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
    loadOtherUser();
    loadMessages();
  }, [otherUserId]);

  const loadOtherUser = async () => {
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
    }
  };

  const loadMessages = async () => {
    if (!user) return;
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
      }));
      setMessages(transformedMessages);
    } catch (error) {
      console.error('Error loading messages:', error);
      Alert.alert('Error', 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!user || !messageText.trim()) return;

    try {
      setSending(true);
      const message = await apiClient.sendMessage(user.id, otherUserId, messageText.trim());
      setMessages([...messages, {
        id: message.id,
        senderId: message.senderId,
        receiverId: message.receiverId,
        content: message.content,
        createdAt: new Date(message.createdAt),
        seen: message.seen,
        sender: message.sender,
      }]);
      setMessageText('');
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message');
    } finally {
      setSending(false);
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

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        renderItem={({ item }) => {
          const isSent = item.senderId === user?.id;
          return (
            <View style={[styles.messageContainer, isSent ? styles.sentMessage : styles.receivedMessage]}>
              <View style={[
                styles.messageBubble,
                { backgroundColor: isSent ? theme.colors.primary : theme.colors.surface }
              ]}>
                <Text style={[styles.messageText, { color: isSent ? '#fff' : theme.colors.text }]}>
                  {item.content}
                </Text>
                <Text style={[styles.messageTime, { color: isSent ? '#fff' : theme.colors.textSecondary, opacity: 0.7 }]}>
                  {formatTime(item.createdAt)}
                </Text>
              </View>
            </View>
          );
        }}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />
      <View style={[styles.inputContainer, { borderTopColor: theme.colors.border }]}>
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  messagesList: {
    padding: 16,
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
  },
  messageText: {
    fontSize: 16,
    marginBottom: 4,
  },
  messageTime: {
    fontSize: 12,
    alignSelf: 'flex-end',
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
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

