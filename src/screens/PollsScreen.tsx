import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import PollCard from '../components/PollCard';
import { Poll } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';

export default function PollsScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [polls, setPolls] = useState<Poll[]>([]);
  const [showComposer, setShowComposer] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPolls();
  }, []);

  const loadPolls = async () => {
    try {
      setLoading(true);
      const fetchedPolls = await apiClient.getPolls();
      const transformedPolls: Poll[] = fetchedPolls.map((p: any) => ({
        id: p.id,
        userId: p.userId,
        user: p.user,
        question: p.question,
        options: p.options,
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

  const handleCreatePoll = async () => {
    if (!user) return;
    
    if (question.trim() && options.every((opt) => opt.trim())) {
      try {
        const pollId = Date.now().toString();
        await apiClient.createPoll({
          id: pollId,
          userId: user.id,
          question,
          options: options.map((opt, idx) => ({
            id: `option-${pollId}-${idx}`,
            text: opt,
          })),
        });
        
        // Reload polls
        loadPolls();
        setQuestion('');
        setOptions(['', '']);
        setShowComposer(false);
      } catch (error) {
        console.error('Error creating poll:', error);
        Alert.alert('Error', 'Failed to create poll');
      }
    }
  };

  const renderPoll = ({ item }: { item: Poll }) => (
    <PollCard poll={item} onVote={handleVote} />
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={polls}
        renderItem={renderPoll}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={[styles.composer, { borderBottomColor: theme.colors.border }]}>
            {showComposer ? (
              <>
                <TextInput
                  style={[styles.input, { 
                    borderColor: theme.colors.inputBorder, 
                    backgroundColor: theme.colors.inputBackground,
                    color: theme.colors.text
                  }]}
                  placeholder="Ask a question..."
                  value={question}
                  onChangeText={setQuestion}
                  placeholderTextColor={theme.colors.placeholder}
                />
                {options.map((opt, idx) => (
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
                      const newOptions = [...options];
                      newOptions[idx] = text;
                      setOptions(newOptions);
                    }}
                    placeholderTextColor={theme.colors.placeholder}
                  />
                ))}
                <TouchableOpacity
                  onPress={() => setOptions([...options, ''])}
                  style={styles.addOptionButton}
                >
                  <Text style={[styles.addOptionText, { color: theme.colors.primary }]}>+ Add Option</Text>
                </TouchableOpacity>
                <View style={styles.composerActions}>
                  <TouchableOpacity
                    onPress={() => {
                      setShowComposer(false);
                      setQuestion('');
                      setOptions(['', '']);
                    }}
                    style={styles.cancelButton}
                  >
                    <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleCreatePoll}
                    style={[styles.postButton, { backgroundColor: theme.colors.primary }]}
                  >
                    <Text style={styles.postButtonText}>Create Poll</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <TouchableOpacity
                onPress={() => setShowComposer(true)}
                style={[styles.composerTrigger, { backgroundColor: theme.colors.inputBackground }]}
              >
                <Text style={[styles.composerTriggerText, { color: theme.colors.placeholder }]}>Create a poll</Text>
              </TouchableOpacity>
            )}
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
  composer: {
    padding: 16,
    borderBottomWidth: 1,
  },
  composerTrigger: {
    padding: 12,
    borderRadius: 24,
  },
  composerTriggerText: {
    fontSize: 16,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  addOptionButton: {
    padding: 12,
    alignItems: 'center',
  },
  addOptionText: {
    fontSize: 16,
  },
  composerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 12,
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
});

