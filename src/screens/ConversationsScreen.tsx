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
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';
import Avatar from '../components/Avatar';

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
    } finally {
      setLoading(false);
    }
  };

  const handleConversationPress = (conversation: Conversation) => {
    if (!user) return;
    navigation.navigate('Chat' as never, { otherUserId: conversation.userId, otherUser: conversation.user } as never);
  };

  const formatLastMessage = (conversation: Conversation): string => {
    if (!conversation.lastMessageTime) return '';

    const isFromCurrentUser = conversation.lastMessageSenderId === user?.id;
    const hasImage = Boolean(conversation.lastMessageImageUrl);
    const hasText = Boolean(conversation.lastMessage && conversation.lastMessage.trim());

    const prefix = isFromCurrentUser ? 'You: ' : '';

    if (hasImage && !hasText) {
      return `${prefix}Sent an image`;
    } else if (hasText) {
       return `${prefix}${conversation.lastMessage}`;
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
      <TopOverlay height={TOP_INSET} />

      {/* Standardized Header */}
      <View style={[styles.header, { height: TOP_INSET + 50, paddingTop: TOP_INSET, borderBottomColor: theme.colors.border }]}>
        <View style={styles.headerContent}>
          {/* Left Spacer */}
          <View style={{ width: 40 }} />

          <Text style={[styles.headerTitle, { color: '#00ba7c' }]}>$STACKD</Text>

          {/* Right Action: New Message */}
          <TouchableOpacity
            onPress={() => navigation.navigate('NewMessage' as never)}
            style={styles.headerButton}
          >
            <Ionicons name="create-outline" size={24} color={theme.colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.userId}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.conversationItem, { borderBottomColor: theme.colors.border }]}
            onPress={() => handleConversationPress(item)}
            activeOpacity={0.7}
          >
            <View style={styles.avatarContainer}>
              <Avatar user={item.user} size={25} />
            </View>
            <View style={styles.conversationContent}>
              <View style={styles.conversationHeader}>
                <Text style={[styles.userName, { color: theme.colors.text }]} numberOfLines={1}>
                  {item.user.displayName || item.user.username}
                </Text>
                <Text style={[styles.time, { color: theme.colors.textSecondary }]}>
                  {formatTime(item.lastMessageTime)}
                </Text>
              </View>
              <View style={styles.conversationFooter}>
                <Text
                  style={[
                    styles.lastMessage,
                    { color: item.unreadCount > 0 ? theme.colors.text : theme.colors.textSecondary, fontWeight: item.unreadCount > 0 ? '600' : '400' }
                  ]}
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
        contentContainerStyle={{ paddingBottom: 120, paddingTop: TOP_INSET + 60 }}
      />
    </View>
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
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  headerButton: {
    width: 40,
    alignItems: 'flex-end',
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  avatarContainer: {
    marginRight: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  conversationContent: {
    flex: 1,
    justifyContent: 'center',
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  time: {
    fontSize: 12,
  },
  conversationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    flex: 1,
    fontSize: 14,
    marginRight: 8,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  unreadText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
  },
});

