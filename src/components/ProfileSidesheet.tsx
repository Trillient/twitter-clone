import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Animated,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { formatNetWorth, getNetWorthStyle } from '../utils/netWorth';

interface ProfileSidesheetProps {
  visible: boolean;
  onClose: () => void;
  onNavigate: (screen: string) => void;
}

export default function ProfileSidesheet({ visible, onClose }: ProfileSidesheetProps) {
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const slideAnim = React.useRef(new Animated.Value(-300)).current;
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      slideAnim.setValue(-300);
      fadeAnim.setValue(0);
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 65,
          friction: 11,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const handleNavigate = (screen: string) => {
    onClose();
    // Navigate using React Navigation
    (navigation as any).navigate(screen);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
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
              {user && (
                <>
                  <Text style={[styles.displayName, { color: theme.colors.text }]}>
                    {user.displayName}
                  </Text>
                  <Text style={[styles.username, { color: theme.colors.textSecondary }]}>
                    @{user.username}
                  </Text>
                  {/* Net Worth Display */}
                  <View style={[styles.netWorthContainer, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                    <Text style={[styles.netWorthLabel, { color: theme.colors.textSecondary }]}>
                      Net Worth
                    </Text>
                    <Text style={[styles.netWorthValue, getNetWorthStyle(user.netWorth, isDark)]}>
                      {formatNetWorth(user.netWorth)}
                    </Text>
                  </View>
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
        <TouchableOpacity
          style={styles.overlayTouchable}
          activeOpacity={1}
          onPress={onClose}
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flexDirection: 'row',
  },
  overlayTouchable: {
    flex: 1,
  },
  drawer: {
    width: 300,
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
  displayName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  username: {
    fontSize: 16,
  },
  netWorthContainer: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    width: '100%',
  },
  netWorthLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  netWorthValue: {
    fontSize: 24,
    fontWeight: 'bold',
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
