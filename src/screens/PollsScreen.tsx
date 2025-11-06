import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Alert,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import PollCard from '../components/PollCard';
import { Poll } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';

export default function PollsScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation();


  useFocusEffect(
    React.useCallback(() => {
      loadPolls();
    }, [])
  );

  const loadPolls = async () => {
    try {
      setLoading(true);
      const fetchedPolls = await apiClient.getPolls();
      const transformedPolls: Poll[] = fetchedPolls.map((p: any) => ({
        id: p.id,
        userId: p.userId,
        user: p.user,
        question: p.question,
        options: p.options.map((opt: any) => ({
          id: opt.id,
          text: opt.text,
          votes: opt.votes,
          voters: opt.voters || [],
          averageNetWorth: opt.averageNetWorth || 0,
        })),
        createdAt: new Date(p.createdAt),
        expiresAt: p.expiresAt ? new Date(p.expiresAt) : undefined,
      }));
      setPolls(transformedPolls);
    } catch (error) {
      console.error('Error loading polls:', error);
      Alert.alert('Error', 'Failed to load polls');
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (pollId: string, optionId: string) => {
    if (!user) return;

    try {
      await apiClient.votePoll(pollId, optionId, user.id);
      // Reload polls to get updated vote counts
      loadPolls();
    } catch (error) {
      console.error('Error voting on poll:', error);
      Alert.alert('Error', 'Failed to vote on poll');
    }
  };

  const renderPoll = ({ item }: { item: Poll }) => (
    <PollCard poll={item} onVote={handleVote} />
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <TopOverlay height={TOP_INSET} />
      <FlatList
        data={polls}
        renderItem={renderPoll}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 110, paddingTop: TOP_INSET }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // top fade handled by TopOverlay
});

