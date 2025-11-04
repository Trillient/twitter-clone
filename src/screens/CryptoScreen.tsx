import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';

export default function CryptoScreen() {
  const { theme } = useTheme();
  const { user, refreshUser } = useAuth();
  const [btcAddress, setBtcAddress] = useState('');
  const [showBtcInput, setShowBtcInput] = useState(false);

  const handleVerifyBTC = async () => {
    if (!user) return;

    if (btcAddress.trim() && user) {
      try {
        await apiClient.updateUser(user.id, {
          btcAddress: btcAddress.trim(),
          cryptoVerified: true,
        });
        await refreshUser();
        setShowBtcInput(false);
        setBtcAddress('');
        Alert.alert('Success', 'BTC address saved. Send BTC to verify.');
      } catch (error) {
        Alert.alert('Error', 'Failed to save BTC address');
      }
    }
  };

  const handleCryptoLink = () => {
    // Open crypto link - you can customize this URL
    const cryptoUrl = 'https://bitcoin.org';
    Linking.openURL(cryptoUrl).catch((err) => {
      Alert.alert('Error', 'Could not open crypto link');
    });
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Crypto Link */}
      <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Crypto</Text>
        <TouchableOpacity
          style={[styles.linkItem, { borderColor: theme.colors.border }]}
          onPress={handleCryptoLink}
        >
          <View style={styles.linkContent}>
            <Ionicons 
              name="logo-bitcoin" 
              size={24} 
              color={theme.colors.verified} 
            />
            <Text style={[styles.linkText, { color: theme.colors.text }]}>
              Learn More About Bitcoin
            </Text>
          </View>
          <Ionicons 
            name="chevron-forward" 
            size={20} 
            color={theme.colors.textSecondary} 
          />
        </TouchableOpacity>
      </View>

      {/* BTC Address */}
      {user && (
        <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Bitcoin Address</Text>
          {!user.cryptoVerified ? (
            <>
              {showBtcInput ? (
                <View style={styles.btcInputContainer}>
                  <TextInput
                    style={[styles.btcInput, {
                      borderColor: theme.colors.inputBorder,
                      backgroundColor: theme.colors.inputBackground,
                      color: theme.colors.text
                    }]}
                    placeholder="Enter BTC address"
                    value={btcAddress}
                    onChangeText={setBtcAddress}
                    placeholderTextColor={theme.colors.placeholder}
                  />
                  <View style={styles.btcActions}>
                    <TouchableOpacity
                      onPress={() => {
                        setShowBtcInput(false);
                        setBtcAddress('');
                      }}
                      style={styles.cancelButton}
                    >
                      <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleVerifyBTC}
                      style={[styles.verifyButton, { backgroundColor: theme.colors.primary }]}
                    >
                      <Text style={styles.verifyButtonText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={[styles.btcHint, { color: theme.colors.textSecondary }]}>
                    Send BTC to this address to verify your account
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.verifyButton, { backgroundColor: theme.colors.primary }]}
                  onPress={() => setShowBtcInput(true)}
                >
                  <Text style={styles.verifyButtonText}>Link BTC Address</Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <View style={styles.verifiedContainer}>
              <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.verified }]}>
                <Text style={styles.verifiedText}>₿ Verified</Text>
              </View>
              <Text style={[styles.verifiedInfo, { color: theme.colors.text }]}>
                BTC Address: {user.btcAddress}
              </Text>
              <Text style={[styles.verifiedHint, { color: theme.colors.textSecondary }]}>
                Send BTC to verify your account
              </Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  linkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderWidth: 1,
    borderRadius: 8,
    marginTop: 8,
  },
  linkContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  linkText: {
    fontSize: 16,
  },
  btcInputContainer: {
    marginTop: 8,
  },
  btcInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  btcActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginBottom: 8,
  },
  cancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  cancelText: {
    fontSize: 16,
  },
  verifyButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: 'center',
  },
  verifyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  btcHint: {
    fontSize: 14,
    marginTop: 8,
  },
  verifiedContainer: {
    marginTop: 8,
  },
  verifiedBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 12,
  },
  verifiedText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  verifiedInfo: {
    fontSize: 14,
    marginBottom: 4,
  },
  verifiedHint: {
    fontSize: 12,
  },
});

