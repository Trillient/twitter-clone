import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Conversation } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';

export default function ConversationsScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Remove headerLeft override so back button can show when navigated to
    navigation.setOptions({
      headerLeft: undefined,
    });
  }, [navigation]);

  useFocusEffect(
    React.useCallback(() => {
      // Refresh conversations when tab is focused
      loadConversations();
    }, [user])
  );

  useEffect(() => {
    loadConversations();
  }, [user]);

  const loadConversations = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const conversationsData = await apiClient.getConversations(user.id);
      const transformedConversations: Conversation[] = conversationsData.map((c: any) => ({
        userId: c.userId,
        user: c.user,
        lastMessage: c.lastMessage,
        lastMessageImageUrl: c.lastMessageImageUrl || null,
        lastMessageSenderId: c.lastMessageSenderId || null,
        lastMessageTime: new Date(c.lastMessageTime),
        unreadCount: c.unreadCount || 0,
      }));
      setConversations(transformedConversations);
    } catch (error) {
      console.error('Error loading conversations:', error);
      Alert.alert('Error', 'Failed to load conversations');
    } finally {
      setLoading(false);
    }
  };

  const handleConversationPress = (conversation: Conversation) => {
    if (!user) return;
    navigation.navigate('Chat' as never, { otherUserId: conversation.userId } as never);
  };

  const formatLastMessage = (conversation: Conversation): string => {
    if (!conversation.lastMessageTime) return '';
    
    const isFromCurrentUser = conversation.lastMessageSenderId === user?.id;
    const hasImage = Boolean(conversation.lastMessageImageUrl);
    const hasText = Boolean(conversation.lastMessage && conversation.lastMessage.trim());
    
    if (hasImage && !hasText) {
      // Image only
      return isFromCurrentUser ? 'You sent an image' : `${conversation.user.displayName} sent an image`;
    } else if (hasImage && hasText) {
      // Image with text
      const preview = conversation.lastMessage.length > 50 
        ? conversation.lastMessage.substring(0, 50) + '...'
        : conversation.lastMessage;
      return isFromCurrentUser 
        ? `You: ${preview}` 
        : `${conversation.user.displayName}: ${preview}`;
    } else if (hasText) {
      // Text only
      const preview = conversation.lastMessage.length > 50 
        ? conversation.lastMessage.substring(0, 50) + '...'
        : conversation.lastMessage;
      return isFromCurrentUser 
        ? `You: ${preview}` 
        : `${conversation.user.displayName}: ${preview}`;
    }
    
    return '';
  };

  const formatTime = (date: Date): string => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d`;
    if (hours > 0) return `${hours}h`;
    if (minutes > 0) return `${minutes}m`;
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
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.userId}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.conversationItem, { borderBottomColor: theme.colors.border }]}
            onPress={() => handleConversationPress(item)}
          >
            {item.user.avatar ? (
              <Image source={{ uri: item.user.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: '#888' }]}>
                <Ionicons name="person" size={20} color="#fff" />
              </View>
            )}
            <View style={styles.conversationContent}>
              <View style={styles.conversationHeader}>
                <Text style={[styles.userName, { color: theme.colors.text }]}>
                  {item.user.displayName}
                </Text>
                <Text style={[styles.time, { color: theme.colors.textSecondary }]}>
                  {formatTime(item.lastMessageTime)}
                </Text>
              </View>
              <View style={styles.conversationFooter}>
                <Text
                  style={[styles.lastMessage, { color: theme.colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {formatLastMessage(item)}
                </Text>
                {item.unreadCount > 0 && (
                  <View style={[styles.unreadBadge, { backgroundColor: theme.colors.primary }]}>
                    <Text style={styles.unreadText}>{item.unreadCount}</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={64} color={theme.colors.textSecondary} />
            <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
              No conversations yet
            </Text>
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
  conversationItem: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  conversationContent: {
    flex: 1,
    justifyContent: 'center',
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
  },
  time: {
    fontSize: 14,
  },
  conversationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    flex: 1,
    fontSize: 14,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    marginLeft: 8,
  },
  unreadText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
  },
});

