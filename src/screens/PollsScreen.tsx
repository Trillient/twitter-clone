import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import PollCard from '../components/PollCard';
import { Poll } from '../types';
import { mockPolls, mockCurrentUser } from '../utils/mockData';

export default function PollsScreen() {
  const [polls, setPolls] = useState<Poll[]>(mockPolls);
  const [showComposer, setShowComposer] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);

  const handleVote = (pollId: string, optionId: string) => {
    setPolls((prevPolls) =>
      prevPolls.map((poll) => {
        if (poll.id === pollId) {
          const updatedOptions = poll.options.map((opt) => {
            if (opt.id === optionId) {
              const alreadyVoted = opt.voters.includes(mockCurrentUser.id);
              return {
                ...opt,
                votes: alreadyVoted ? opt.votes - 1 : opt.votes + 1,
                voters: alreadyVoted
                  ? opt.voters.filter((id) => id !== mockCurrentUser.id)
                  : [...opt.voters, mockCurrentUser.id],
              };
            }
            return {
              ...opt,
              voters: opt.voters.filter((id) => id !== mockCurrentUser.id),
            };
          });
          return { ...poll, options: updatedOptions };
        }
        return poll;
      })
    );
  };

  const handleCreatePoll = () => {
    if (question.trim() && options.every((opt) => opt.trim())) {
      const newPoll: Poll = {
        id: Date.now().toString(),
        userId: mockCurrentUser.id,
        user: mockCurrentUser,
        question,
        options: options.map((opt, idx) => ({
          id: `option-${idx}`,
          text: opt,
          votes: 0,
          voters: [],
        })),
        createdAt: new Date(),
      };
      setPolls([newPoll, ...polls]);
      setQuestion('');
      setOptions(['', '']);
      setShowComposer(false);
    }
  };

  const renderPoll = ({ item }: { item: Poll }) => (
    <PollCard poll={item} onVote={handleVote} />
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={polls}
        renderItem={renderPoll}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={styles.composer}>
            {showComposer ? (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Ask a question..."
                  value={question}
                  onChangeText={setQuestion}
                  placeholderTextColor="#666"
                />
                {options.map((opt, idx) => (
                  <TextInput
                    key={idx}
                    style={styles.input}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChangeText={(text) => {
                      const newOptions = [...options];
                      newOptions[idx] = text;
                      setOptions(newOptions);
                    }}
                    placeholderTextColor="#666"
                  />
                ))}
                <TouchableOpacity
                  onPress={() => setOptions([...options, ''])}
                  style={styles.addOptionButton}
                >
                  <Text style={styles.addOptionText}>+ Add Option</Text>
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
                    <Text style={styles.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleCreatePoll}
                    style={styles.postButton}
                  >
                    <Text style={styles.postButtonText}>Create Poll</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <TouchableOpacity
                onPress={() => setShowComposer(true)}
                style={styles.composerTrigger}
              >
                <Text style={styles.composerTriggerText}>Create a poll</Text>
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
    backgroundColor: '#ffffff',
  },
  composer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  composerTrigger: {
    padding: 12,
    backgroundColor: '#f7f9fa',
    borderRadius: 24,
  },
  composerTriggerText: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e1e8ed',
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
    color: '#1DA1F2',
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
    color: '#666',
    fontSize: 16,
  },
  postButton: {
    backgroundColor: '#1DA1F2',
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

