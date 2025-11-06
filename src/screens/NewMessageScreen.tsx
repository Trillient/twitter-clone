import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { User } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';

export default function NewMessageScreen() {
  const { theme } = useTheme();
  const { user: currentUser } = useAuth();
  const navigation = useNavigation();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    if (!currentUser) return;
    try {
      setLoading(true);
      const allUsers = await apiClient.getUsers();
      // Filter out the current user and sort by username
      const otherUsers = allUsers
        .filter((u: User) => u.id !== currentUser.id)
        .sort((a: User, b: User) => a.username.localeCompare(b.username));
      setUsers(otherUsers);
    } catch (error) {
      console.error('Error loading users:', error);
      Alert.alert('Error', 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleUserPress = (selectedUser: User) => {
    // Navigate to the Chat screen with the selected user
    // Since we're in a modal, we need to dismiss it first and then navigate
    navigation.goBack();
    // Use setTimeout to ensure the modal is dismissed before navigating
    setTimeout(() => {
      navigation.navigate('DMs' as never, {
        screen: 'Chat',
        params: { otherUserId: selectedUser.id }
      } as never);
    }, 100);
  };

  const filteredUsers = users.filter(u =>
    (u.displayName && u.displayName.toLowerCase().includes(searchText.toLowerCase())) ||
    (u.username && u.username.toLowerCase().includes(searchText.toLowerCase()))
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <TopOverlay height={TOP_INSET} />
      <View style={{ paddingTop: TOP_INSET }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="close" size={28} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>New Message</Text>
        </View>
        <View style={styles.searchContainer}>
          <TextInput
            style={[styles.searchInput, {
              backgroundColor: theme.colors.inputBackground,
              color: theme.colors.text,
              borderColor: theme.colors.border
            }]}
            placeholder="Search for a user..."
            placeholderTextColor={theme.colors.placeholder}
            value={searchText}
            onChangeText={setSearchText}
          />
        </View>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 20 }} size="large" color={theme.colors.primary} />
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.userItem, { borderBottomColor: theme.colors.border }]}
              onPress={() => handleUserPress(item)}
            >
              <View>
                <Text style={[styles.userName, { color: theme.colors.text }]}>{item.displayName}</Text>
                <Text style={[styles.userHandle, { color: theme.colors.textSecondary }]}>@{item.username}</Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                No users found.
              </Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 24,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  searchInput: {
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
  },
  userHandle: {
    fontSize: 14,
    marginTop: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 40,
  },
  emptyText: {
    fontSize: 16,
  },
});
