import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../utils/api';
import TopOverlay from '../components/TopOverlay';
import { TOP_INSET } from '../constants/layout';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

// TODO: Replace with your own Google Places API Key
const GOOGLE_PLACES_API_KEY = 'YOUR_GOOGLE_PLACES_API_KEY';

export default function SettingsScreen() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, refreshUser, logout } = useAuth();
  const [editingUsername, setEditingUsername] = useState(false);
  const [username, setUsername] = useState('');
  const [changingBankRegion, setChangingBankRegion] = useState(false);
  const [changingLocation, setChangingLocation] = useState(false);
  const [showLocationSearch, setShowLocationSearch] = useState(false);
  const [editingAge, setEditingAge] = useState(false);
  const [age, setAge] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSelectLocation = async (data: any, details: any) => {
    if (!user) return;
    const city = details?.address_components?.find((comp: any) => comp.types.includes('locality'))?.long_name;
    const country = details?.address_components?.find((comp: any) => comp.types.includes('country'))?.long_name;
    const location = city && country ? `${city}, ${country}` : data.description;

    try {
      setChangingLocation(true);
      await apiClient.updateUser(user.id, { location });
      await refreshUser();
      Alert.alert('Success', `Location set to ${location}`);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update location');
    } finally {
      setChangingLocation(false);
      setShowLocationSearch(false);
    }
  };

  const handleChangeBankRegion = () => {
    Alert.alert(
      'Select Bank Region',
      'Choose your preferred currency region',
      [
        {
          text: 'USD (United States)',
          onPress: async () => {
            if (!user) return;
            try {
              setChangingBankRegion(true);
              await apiClient.updateUser(user.id, { bankRegion: 'USD' });
              await refreshUser();
              Alert.alert('Success', 'Bank region set to USD');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to update bank region');
            } finally {
              setChangingBankRegion(false);
            }
          },
        },
        {
          text: 'EUR (Europe)',
          onPress: async () => {
            if (!user) return;
            try {
              setChangingBankRegion(true);
              await apiClient.updateUser(user.id, { bankRegion: 'EUR' });
              await refreshUser();
              Alert.alert('Success', 'Bank region set to EUR');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to update bank region');
            } finally {
              setChangingBankRegion(false);
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // TODO: Implement delete account API call
              Alert.alert('Info', 'Account deletion is not yet implemented');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete account');
            }
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  const handleSaveAge = async () => {
    if (!user) return;
    const ageNum = parseInt(age);
    if (isNaN(ageNum) || ageNum < 13 || ageNum > 120) {
      Alert.alert('Error', 'Please enter a valid age (13-120)');
      return;
    }

    try {
      setSaving(true);
      await apiClient.updateUser(user.id, { age: ageNum });
      await refreshUser();
      setEditingAge(false);
      Alert.alert('Success', 'Age updated!');
    } catch (error) {
      Alert.alert('Error', 'Failed to update age');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUsername = async () => {
    if (!user) return;
    const trimmed = username.trim();
    if (!trimmed) {
      Alert.alert('Error', 'Username cannot be empty');
      return;
    }

    try {
      setSaving(true);
      // Enforce username and display name to always be the same
      await apiClient.updateUser(user.id, { username: trimmed, displayName: trimmed });
      await refreshUser();
      setEditingUsername(false);
      Alert.alert('Success', 'Username updated!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update username');
    } finally {
      setSaving(false);
    }
  };

  const handleChangeGender = () => {
    Alert.alert(
      'Select Gender',
      'Choose your gender',
      [
        {
          text: 'Male',
          onPress: async () => {
            if (!user) return;
            try {
              await apiClient.updateUser(user.id, { gender: 'Male' });
              await refreshUser();
              Alert.alert('Success', 'Gender updated!');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to update gender');
            }
          },
        },
        {
          text: 'Female',
          onPress: async () => {
            if (!user) return;
            try {
              await apiClient.updateUser(user.id, { gender: 'Female' });
              await refreshUser();
              Alert.alert('Success', 'Gender updated!');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to update gender');
            }
          },
        },
        {
          text: 'Non-binary',
          onPress: async () => {
            if (!user) return;
            try {
              await apiClient.updateUser(user.id, { gender: 'Non-binary' });
              await refreshUser();
              Alert.alert('Success', 'Gender updated!');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to update gender');
            }
          },
        },
        {
          text: 'Prefer not to say',
          onPress: async () => {
            if (!user) return;
            try {
              await apiClient.updateUser(user.id, { gender: 'Prefer not to say' });
              await refreshUser();
              Alert.alert('Success', 'Gender updated!');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to update gender');
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <TopOverlay height={TOP_INSET} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
      {/* Profile Settings */}
      {user && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>PROFILE</Text>

          {/* Name (username + display name stay in sync) */}
          <View style={styles.settingItem}>
            <View style={styles.settingContent}>
              <Ionicons name="person-circle-outline" size={22} color={theme.colors.text} />
              <View style={styles.settingTextContainer}>
                <Text style={[styles.settingText, { color: theme.colors.text }]}>Name</Text>
                {editingUsername ? (
                  <View style={styles.editRow}>
                    <TextInput
                      style={[styles.editInput, {
                        borderColor: theme.colors.inputBorder,
                        backgroundColor: theme.colors.inputBackground,
                        color: theme.colors.text
                      }]}
                      value={username}
                      onChangeText={setUsername}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="Enter name"
                      placeholderTextColor={theme.colors.placeholder}
                      autoFocus
                    />
                    <TouchableOpacity onPress={handleSaveUsername} disabled={saving}>
                      {saving ? <ActivityIndicator size="small" /> : <Ionicons name="checkmark" size={24} color={theme.colors.primary} />}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setEditingUsername(false)}>
                      <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={[styles.settingSubtext, { color: theme.colors.textSecondary }]}>
                    {user.displayName || user.username}
                  </Text>
                )}
              </View>
            </View>
            {!editingUsername && (
              <TouchableOpacity onPress={() => { setEditingUsername(true); setUsername(user.displayName || user.username); }}>
                <Ionicons name="pencil" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Age */}
          <View style={styles.settingItem}>
            <View style={styles.settingContent}>
              <Ionicons name="calendar-outline" size={22} color={theme.colors.text} />
              <View style={styles.settingTextContainer}>
                <Text style={[styles.settingText, { color: theme.colors.text }]}>Age</Text>
                {editingAge ? (
                  <View style={styles.editRow}>
                    <TextInput
                      style={[styles.editInput, {
                        borderColor: theme.colors.inputBorder,
                        backgroundColor: theme.colors.inputBackground,
                        color: theme.colors.text
                      }]}
                      value={age}
                      onChangeText={setAge}
                      placeholder="Enter age"
                      placeholderTextColor={theme.colors.placeholder}
                      keyboardType="number-pad"
                      autoFocus
                    />
                    <TouchableOpacity onPress={handleSaveAge} disabled={saving}>
                      {saving ? <ActivityIndicator size="small" /> : <Ionicons name="checkmark" size={24} color={theme.colors.primary} />}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setEditingAge(false)}>
                      <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={[styles.settingSubtext, { color: theme.colors.textSecondary }]}>
                    {user.age ? `${user.age} years old` : 'Not set'}
                  </Text>
                )}
              </View>
            </View>
            {!editingAge && (
              <TouchableOpacity onPress={() => { setEditingAge(true); setAge(user.age?.toString() || ''); }}>
                <Ionicons name="pencil" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Gender */}
          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleChangeGender}
          >
            <View style={styles.settingContent}>
              <Ionicons
                name="person-outline"
                size={22}
                color={theme.colors.text}
              />
              <View style={styles.settingTextContainer}>
                <Text style={[styles.settingText, { color: theme.colors.text }]}>
                  Gender
                </Text>
                <Text style={[styles.settingSubtext, { color: theme.colors.textSecondary }]}>
                  {user.gender || 'Not set'}
                </Text>
              </View>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>

          {/* Location */}
          <View style={styles.settingItem}>
            <View style={styles.settingContent}>
              <Ionicons
                name="location-outline"
                size={22}
                color={theme.colors.text}
              />
              <View style={styles.settingTextContainer}>
                <Text style={[styles.settingText, { color: theme.colors.text }]}>
                  Location
                </Text>
                <Text style={[styles.settingSubtext, { color: theme.colors.textSecondary }]}>
                  {user.location || 'Not set'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => setShowLocationSearch(!showLocationSearch)}>
              <Ionicons
                name={showLocationSearch ? "close" : "pencil"}
                size={20}
                color={theme.colors.textSecondary}
              />
            </TouchableOpacity>
          </View>
          {showLocationSearch && (
            <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
              <GooglePlacesAutocomplete
                placeholder="Search for a city"
                onPress={handleSelectLocation}
                query={{
                  key: GOOGLE_PLACES_API_KEY,
                  language: 'en',
                  types: '(cities)',
                }}
                styles={{
                  textInput: {
                    backgroundColor: theme.colors.inputBackground,
                    color: theme.colors.text,
                    borderColor: theme.colors.inputBorder,
                    borderWidth: 1,
                    borderRadius: 8,
                    paddingHorizontal: 12,
                    height: 44,
                  },
                  listView: {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    borderWidth: 1,
                    borderRadius: 8,
                    marginTop: 4,
                  },
                  row: {
                    backgroundColor: theme.colors.surface,
                  },
                  description: {
                    color: theme.colors.text,
                  },
                  separator: {
                    backgroundColor: theme.colors.border,
                  },
                }}
                fetchDetails
                enablePoweredByContainer={false}
              />
            </View>
          )}
        </View>
      )}

      {/* Appearance */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>APPEARANCE</Text>
        <TouchableOpacity
          style={styles.settingItem}
          onPress={toggleTheme}
        >
          <View style={styles.settingContent}>
            <Ionicons
              name={isDark ? 'moon' : 'sunny'}
              size={22}
              color={theme.colors.text}
            />
            <View style={styles.settingTextContainer}>
              <Text style={[styles.settingText, { color: theme.colors.text }]}>
                Theme
              </Text>
              <Text style={[styles.settingSubtext, { color: theme.colors.textSecondary }]}>
                {isDark ? 'Dark Mode' : 'Light Mode'}
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={theme.colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Bank Region */}
      {user && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>FINANCIAL</Text>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleChangeBankRegion}
            disabled={changingBankRegion}
          >
            <View style={styles.settingContent}>
              <Ionicons
                name="cash-outline"
                size={22}
                color={theme.colors.text}
              />
              <View style={styles.settingTextContainer}>
                <Text style={[styles.settingText, { color: theme.colors.text }]}>
                  Bank Region
                </Text>
                <Text style={[styles.settingSubtext, { color: theme.colors.textSecondary }]}>
                  {user.bankRegion || 'USD (Default)'}
                </Text>
              </View>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Account Actions */}
      {user && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>ACCOUNT</Text>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleDeleteAccount}
          >
            <View style={styles.settingContent}>
              <Ionicons
                name="trash-outline"
                size={22}
                color={theme.colors.error}
              />
              <Text style={[styles.settingText, { color: theme.colors.error }]}>
                Delete Account
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Sign Out */}
      {user && (
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.signOutButton, { borderColor: theme.colors.border }]}
            onPress={handleSignOut}
          >
            <Text style={[styles.signOutText, { color: theme.colors.error }]}>Sign Out</Text>
          </TouchableOpacity>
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
  scrollContent: {
    paddingTop: TOP_INSET,
    paddingBottom: 120,
  },
  section: {
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    letterSpacing: 0.5,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  settingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  settingTextContainer: {
    flex: 1,
  },
  settingText: {
    fontSize: 16,
    marginBottom: 2,
  },
  settingSubtext: {
    fontSize: 14,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  editInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    fontSize: 14,
  },
  signOutButton: {
    margin: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
