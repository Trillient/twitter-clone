import React from 'react';
import { Modal, View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { formatNetWorth } from '../utils/netWorth';
import { PollOption } from '../types';

interface PollStatsModalProps {
  visible: boolean;
  onClose: () => void;
  options: PollOption[];
  totalVotes: number;
}

export default function PollStatsModal({ visible, onClose, options, totalVotes }: PollStatsModalProps) {
  const { theme, isDark } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: isDark ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.4)' }]}>
        <View style={[styles.content, { backgroundColor: theme.colors.surface }]}>
          <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
            <Text style={[styles.title, { color: theme.colors.text }]}>Voter Statistics</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.scrollView}>
            {options.map((option) => {
              const percentage = totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;
              return (
                <View key={option.id} style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}>
                  <View style={styles.optionHeader}>
                    <Text style={[styles.optionText, { color: theme.colors.text }]}>{option.text}</Text>
                    <Text style={[styles.percentage, { color: theme.colors.primary }]}>{Math.round(percentage)}%</Text>
                  </View>
                  
                  <View style={styles.statRow}>
                    <View style={styles.statItem}>
                      <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Votes</Text>
                      <Text style={[styles.statValue, { color: theme.colors.text }]}>{option.votes}</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Avg Net Worth</Text>
                      <Text style={[styles.statValue, { color: '#00ba7c' }]}>
                        {option.averageNetWorth ? formatNetWorth(option.averageNetWorth) : '$0'}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
            
            <View style={styles.footer}>
               <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
                 Based on verified user data
               </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  content: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    minHeight: '40%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 4,
  },
  scrollView: {
    padding: 16,
  },
  optionRow: {
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  optionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionText: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 12,
  },
  percentage: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  statRow: {
    flexDirection: 'row',
    gap: 24,
  },
  statItem: {
    flex: 1,
  },
  statLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
  }
});

