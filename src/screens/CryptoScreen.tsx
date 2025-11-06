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
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import { isValidBitcoinAddress, calculateNetWorthFromBTC } from '../utils/bitcoin';
import { isValidEthereumAddress, calculateNetWorthFromETH } from '../utils/ethereum';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';

export default function CryptoScreen() {
  const { theme } = useTheme();
  const { user, refreshUser } = useAuth();
  const [btcAddress, setBtcAddress] = useState('');
  const [showBtcInput, setShowBtcInput] = useState(false);
  const [validating, setValidating] = useState(false);
  const [ethAddress, setEthAddress] = useState('');
  const [showEthInput, setShowEthInput] = useState(false);
  const [validatingEth, setValidatingEth] = useState(false);

  const handleVerifyBTC = async () => {
    if (!user) return;

    if (!btcAddress.trim()) {
      Alert.alert('Error', 'Please enter a Bitcoin address');
      return;
    }

    // Validate address
    if (!isValidBitcoinAddress(btcAddress.trim())) {
      Alert.alert('Error', 'Invalid Bitcoin address format');
      return;
    }

    try {
      setValidating(true);

      // Calculate net worth from Bitcoin balance
      const netWorth = await calculateNetWorthFromBTC(btcAddress.trim());

      // Update user with address and calculated net worth
      await apiClient.updateUser(user.id, {
        btcAddress: btcAddress.trim(),
        cryptoVerified: true,
        netWorth: netWorth,
      });

      await refreshUser();
      setShowBtcInput(false);
      setBtcAddress('');
      Alert.alert('Success', `BTC address linked! Net worth updated to $${netWorth.toFixed(2)}`);
    } catch (error: any) {
      console.error('Error linking BTC address:', error);
      Alert.alert('Error', error.message || 'Failed to link BTC address');
    } finally {
      setValidating(false);
    }
  };

  const handleUnlinkBTC = async () => {
    if (!user) return;

    Alert.alert(
      'Unlink BTC Address',
      'Are you sure you want to unlink your Bitcoin address? This will remove crypto verification.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unlink',
          style: 'destructive',
          onPress: async () => {
            try {
              setValidating(true);
              await apiClient.updateUser(user.id, {
                btcAddress: null,
                cryptoVerified: false,
              });
              await refreshUser();
              Alert.alert('Success', 'BTC address unlinked successfully');
            } catch (error: any) {
              console.error('Error unlinking BTC address:', error);
              Alert.alert('Error', error.message || 'Failed to unlink BTC address');
            } finally {
              setValidating(false);
            }
          },
        },
      ]
    );
  };

  const handleVerifyETH = async () => {
    if (!user) return;

    if (!ethAddress.trim()) {
      Alert.alert('Error', 'Please enter an Ethereum address');
      return;
    }

    // Validate address
    if (!isValidEthereumAddress(ethAddress.trim())) {
      Alert.alert('Error', 'Invalid Ethereum address format');
      return;
    }

    try {
      setValidatingEth(true);

      // Calculate net worth from Ethereum balance
      const netWorth = await calculateNetWorthFromETH(ethAddress.trim());

      // Update user with address and calculated net worth
      await apiClient.updateUser(user.id, {
        ethAddress: ethAddress.trim(),
        cryptoVerified: true,
        netWorth: user.netWorth + netWorth, // Add ETH worth to existing
      });

      await refreshUser();
      setShowEthInput(false);
      setEthAddress('');
      Alert.alert('Success', `ETH address linked! Net worth updated to $${(user.netWorth + netWorth).toFixed(2)}`);
    } catch (error: any) {
      console.error('Error linking ETH address:', error);
      Alert.alert('Error', error.message || 'Failed to link ETH address');
    } finally {
      setValidatingEth(false);
    }
  };

  const handleUnlinkETH = async () => {
    if (!user) return;

    Alert.alert(
      'Unlink ETH Address',
      'Are you sure you want to unlink your Ethereum address?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unlink',
          style: 'destructive',
          onPress: async () => {
            try {
              setValidatingEth(true);
              await apiClient.updateUser(user.id, {
                ethAddress: null,
              });
              await refreshUser();
              Alert.alert('Success', 'ETH address unlinked successfully');
            } catch (error: any) {
              console.error('Error unlinking ETH address:', error);
              Alert.alert('Error', error.message || 'Failed to unlink ETH address');
            } finally {
              setValidatingEth(false);
            }
          },
        },
      ]
    );
  };

  const handleCryptoLink = () => {
    // Open crypto link - you can customize this URL
    const cryptoUrl = 'https://bitcoin.org';
    Linking.openURL(cryptoUrl).catch((err) => {
      Alert.alert('Error', 'Could not open crypto link');
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <TopOverlay height={TOP_INSET} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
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
                      disabled={validating}
                    >
                      <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleVerifyBTC}
                      style={[styles.verifyButton, { backgroundColor: theme.colors.primary }, validating && { opacity: 0.5 }]}
                      disabled={validating}
                    >
                      {validating ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.verifyButtonText}>Link Address</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <Text style={[styles.btcHint, { color: theme.colors.textSecondary }]}>
                    Enter your Bitcoin address to link it to your account and calculate net worth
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
              <TouchableOpacity
                style={[styles.unlinkButton, { borderColor: theme.colors.error }]}
                onPress={handleUnlinkBTC}
              >
                <Text style={[styles.unlinkText, { color: theme.colors.error }]}>Unlink BTC Address</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* ETH Address */}
      {user && (
        <View style={[styles.section, { borderBottomColor: theme.colors.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Ethereum Address</Text>
          {!user.ethAddress ? (
            <>
              {showEthInput ? (
                <View style={styles.btcInputContainer}>
                  <TextInput
                    style={[styles.btcInput, {
                      borderColor: theme.colors.inputBorder,
                      backgroundColor: theme.colors.inputBackground,
                      color: theme.colors.text
                    }]}
                    placeholder="Enter ETH address (0x...)"
                    value={ethAddress}
                    onChangeText={setEthAddress}
                    placeholderTextColor={theme.colors.placeholder}
                  />
                  <View style={styles.btcActions}>
                    <TouchableOpacity
                      onPress={() => {
                        setShowEthInput(false);
                        setEthAddress('');
                      }}
                      style={styles.cancelButton}
                      disabled={validatingEth}
                    >
                      <Text style={[styles.cancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleVerifyETH}
                      style={[styles.verifyButton, { backgroundColor: theme.colors.primary }, validatingEth && { opacity: 0.5 }]}
                      disabled={validatingEth}
                    >
                      {validatingEth ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.verifyButtonText}>Link Address</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <Text style={[styles.btcHint, { color: theme.colors.textSecondary }]}>
                    Enter your Ethereum address to link it to your account
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.verifyButton, { backgroundColor: theme.colors.primary }]}
                  onPress={() => setShowEthInput(true)}
                >
                  <Text style={styles.verifyButtonText}>Link ETH Address</Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <View style={styles.verifiedContainer}>
              <View style={[styles.verifiedBadge, { backgroundColor: '#627EEA' }]}>
                <Text style={styles.verifiedText}>Ξ Linked</Text>
              </View>
              <Text style={[styles.verifiedInfo, { color: theme.colors.text }]}>
                ETH Address: {user.ethAddress.substring(0, 10)}...{user.ethAddress.substring(user.ethAddress.length - 8)}
              </Text>
              <TouchableOpacity
                style={[styles.unlinkButton, { borderColor: theme.colors.error }]}
                onPress={handleUnlinkETH}
              >
                <Text style={[styles.unlinkText, { color: theme.colors.error }]}>Unlink ETH Address</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    zIndex: 1,
  },
  scrollContent: {
    paddingTop: TOP_INSET,
    paddingBottom: 120,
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
  unlinkButton: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  unlinkText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

