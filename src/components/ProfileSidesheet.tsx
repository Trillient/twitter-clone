import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Animated,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';

interface ProfileSidesheetProps {
  visible: boolean;
  onClose: () => void;
  onNavigate: (screen: string) => void;
}

export default function ProfileSidesheet({ visible, onClose }: ProfileSidesheetProps) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const slideAnim = React.useRef(new Animated.Value(-300)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: -300,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const handleNavigate = (screen: string) => {
    onClose();
    // Navigate using React Navigation
    (navigation as any).navigate(screen);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <Animated.View
          style={[
            styles.drawer,
            { 
              backgroundColor: theme.colors.background,
              transform: [{ translateX: slideAnim }],
            },
          ]}
          onStartShouldSetResponder={() => true}
        >
          <ScrollView style={styles.content}>
            {/* Profile Header */}
            <View style={[styles.profileHeader, { borderBottomColor: theme.colors.border }]}>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
              {user?.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: '#888' }]}>
                  <Ionicons name="person" size={32} color="#fff" />
                </View>
              )}
              {user && (
                <>
                  <Text style={[styles.displayName, { color: theme.colors.text }]}>
                    {user.displayName}
                  </Text>
                  <Text style={[styles.username, { color: theme.colors.textSecondary }]}>
                    @{user.username}
                  </Text>
                </>
              )}
            </View>

            {/* Menu Items */}
            <TouchableOpacity
              style={[styles.menuItem, { borderBottomColor: theme.colors.border }]}
              onPress={() => handleNavigate('Account')}
            >
              <View style={styles.menuContent}>
                <Ionicons name="person-outline" size={24} color={theme.colors.text} />
                <Text style={[styles.menuText, { color: theme.colors.text }]}>Account</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuItem, { borderBottomColor: theme.colors.border }]}
              onPress={() => handleNavigate('Settings')}
            >
              <View style={styles.menuContent}>
                <Ionicons name="settings-outline" size={24} color={theme.colors.text} />
                <Text style={[styles.menuText, { color: theme.colors.text }]}>Settings</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuItem, { borderBottomColor: theme.colors.border }]}
              onPress={() => handleNavigate('Crypto')}
            >
              <View style={styles.menuContent}>
                <Ionicons name="logo-bitcoin" size={24} color={theme.colors.verified} />
                <Text style={[styles.menuText, { color: theme.colors.text }]}>Crypto</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flexDirection: 'row',
  },
  drawer: {
    width: 280,
    height: '100%',
    shadowColor: '#000',
    shadowOffset: {
      width: 2,
      height: 0,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  content: {
    flex: 1,
  },
  profileHeader: {
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
    borderBottomWidth: 1,
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  displayName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  username: {
    fontSize: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  menuContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  menuText: {
    fontSize: 18,
  },
});
