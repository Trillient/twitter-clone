import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { mockCurrentUser } from '../utils/mockData';
import { User } from '../types';
import { signInWithApple, signInWithGoogle } from '../utils/auth';

export default function AccountScreen() {
  const [user, setUser] = useState<User | null>(mockCurrentUser);
  const [btcAddress, setBtcAddress] = useState('');
  const [showBtcInput, setShowBtcInput] = useState(false);

  const handleAppleSignIn = async () => {
    try {
      const result = await signInWithApple();
      if (result) {
        setUser(result);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to sign in with Apple');
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const result = await signInWithGoogle();
      if (result) {
        setUser(result);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to sign in with Google');
    }
  };

  const handleVerifyBTC = () => {
    if (btcAddress.trim()) {
      setUser({
        ...user!,
        cryptoVerified: true,
        btcAddress: btcAddress.trim(),
      });
      setShowBtcInput(false);
      setBtcAddress('');
      Alert.alert('Success', 'BTC address saved. Send BTC to verify.');
    }
  };

  const formatNetWorth = (amount: number): string => {
    if (amount >= 1000000) {
      return `$${(amount / 1000000).toFixed(2)}M`;
    }
    if (amount >= 1000) {
      return `$${(amount / 1000).toFixed(2)}K`;
    }
    return `$${amount.toFixed(2)}`;
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={styles.loginContainer}>
          <Text style={styles.loginTitle}>Sign in to Stackd</Text>
          <TouchableOpacity
            style={[styles.signInButton, styles.appleButton]}
            onPress={handleAppleSignIn}
          >
            <Text style={styles.signInButtonText}>Sign in with Apple</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.signInButton, styles.googleButton]}
            onPress={handleGoogleSignIn}
          >
            <Text style={styles.signInButtonText}>Sign in with Google</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user.displayName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.displayName}>{user.displayName}</Text>
        <Text style={styles.username}>@{user.username}</Text>
        <View style={styles.netWorthBadge}>
          <Text style={styles.netWorthText}>
            {formatNetWorth(user.netWorth)}
          </Text>
        </View>
        {user.cryptoVerified && (
          <View style={styles.verifiedBadge}>
            <Text style={styles.verifiedText}>₿ Verified</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Crypto Verification</Text>
        {!user.cryptoVerified ? (
          <>
            {showBtcInput ? (
              <View style={styles.btcInputContainer}>
                <TextInput
                  style={styles.btcInput}
                  placeholder="Enter BTC address"
                  value={btcAddress}
                  onChangeText={setBtcAddress}
                  placeholderTextColor="#666"
                />
                <View style={styles.btcActions}>
                  <TouchableOpacity
                    onPress={() => {
                      setShowBtcInput(false);
                      setBtcAddress('');
                    }}
                    style={styles.cancelButton}
                  >
                    <Text style={styles.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleVerifyBTC}
                    style={styles.verifyButton}
                  >
                    <Text style={styles.verifyButtonText}>Save</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.btcHint}>
                  Send BTC to this address to verify your account
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.verifyButton}
                onPress={() => setShowBtcInput(true)}
              >
                <Text style={styles.verifyButtonText}>Link BTC Address</Text>
              </TouchableOpacity>
            )}
          </>
        ) : (
          <View style={styles.verifiedContainer}>
            <Text style={styles.verifiedInfo}>
              BTC Address: {user.btcAddress}
            </Text>
            <Text style={styles.verifiedHint}>
              Send BTC to verify your account
            </Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loginContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loginTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 32,
    color: '#000',
  },
  signInButton: {
    width: '100%',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  appleButton: {
    backgroundColor: '#000',
  },
  googleButton: {
    backgroundColor: '#4285f4',
  },
  signInButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  profileHeader: {
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1DA1F2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  displayName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 4,
  },
  username: {
    fontSize: 16,
    color: '#666',
    marginBottom: 12,
  },
  netWorthBadge: {
    backgroundColor: '#f7f9fa',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 8,
  },
  netWorthText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  verifiedBadge: {
    backgroundColor: '#f7931a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  verifiedText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  btcInputContainer: {
    marginTop: 8,
  },
  btcInput: {
    borderWidth: 1,
    borderColor: '#e1e8ed',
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
    color: '#666',
    fontSize: 16,
  },
  verifyButton: {
    backgroundColor: '#1DA1F2',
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
    color: '#666',
    marginTop: 8,
  },
  verifiedContainer: {
    marginTop: 8,
  },
  verifiedInfo: {
    fontSize: 14,
    color: '#000',
    marginBottom: 4,
  },
  verifiedHint: {
    fontSize: 12,
    color: '#666',
  },
  logoutButton: {
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e1e8ed',
    borderRadius: 8,
  },
  logoutText: {
    color: '#e0245e',
    fontSize: 16,
    fontWeight: '600',
  },
});

