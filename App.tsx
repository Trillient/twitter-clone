import React from 'react';
import { NavigationContainer, getFocusedRouteNameFromRoute, useNavigation, CommonActions } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, TouchableOpacity, ActivityIndicator, Animated, PanResponder, StyleSheet, Dimensions, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import eventBus from './src/utils/eventBus';

import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { ProfileSheetProvider, useProfileSheet } from './src/contexts/ProfileSheetContext';
import { UnreadCountProvider, useUnreadCount } from './src/contexts/UnreadCountContext';
import MainFeedScreen from './src/screens/MainFeedScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import AccountScreen from './src/screens/AccountScreen';
import PostDetailScreen from './src/screens/PostDetailScreen';
import UserProfileScreen from './src/screens/UserProfileScreen';
import ChatScreen from './src/screens/ChatScreen';
import ConversationsScreen from './src/screens/ConversationsScreen';
import CreatePostScreen from './src/screens/CreatePostScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import CryptoScreen from './src/screens/CryptoScreen';
import ProfileSidesheet from './src/components/ProfileSidesheet';
import NewMessageScreen from './src/screens/NewMessageScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const AuthStack = createNativeStackNavigator();

// Component for the Feed header left button
function FeedHeaderLeft({ route, showProfileSheet, setShowProfileSheet, theme, user, navigation }: any) {
  const routeName = getFocusedRouteNameFromRoute(route) ?? 'FeedMain';

  if (routeName === 'FeedMain') {
    // No icon on Feed main
    return null;
  } else {
    // Hide back button specifically on PostDetail; rely on swipe-to-go-back
    if (routeName === 'PostDetail') {
      return null;
    }
    return (
      <TouchableOpacity
        onPress={() => {
          // Navigate back to FeedMain in the FeedStack
          navigation.dispatch(
            CommonActions.navigate({
              name: 'Feed',
              params: {
                screen: 'FeedMain',
              },
            })
          );
        }}
        style={{ marginLeft: 16 }}
      >
        <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
      </TouchableOpacity>
    );
  }
}

// Component for the DMs header left button
function DMsHeaderLeft({ route, showProfileSheet, setShowProfileSheet, theme, user, navigation }: any) {
  const routeName = getFocusedRouteNameFromRoute(route) ?? 'ConversationsMain';

  if (routeName === 'ConversationsMain') {
    // No icon on DMs main
    return null;
  } else {
    // Show back button on Chat screen
    return (
      <TouchableOpacity
        onPress={() => {
          // Navigate back to ConversationsMain in the DMsStack
          navigation.dispatch(
            CommonActions.navigate({
              name: 'DMs',
              params: {
                screen: 'ConversationsMain',
              },
            })
          );
        }}
        style={{ marginLeft: 16 }}
      >
        <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
      </TouchableOpacity>
    );
  }
}

function FeedStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false, // Hide all stack headers, use tab header instead
      }}
    >
      <Stack.Screen name="FeedMain" component={MainFeedScreen} />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
      <Stack.Screen name="Account" component={AccountScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Crypto" component={CryptoScreen} />
      <Stack.Screen name="CreatePost" component={CreatePostScreen} />
    </Stack.Navigator>
  );
}

function DMsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false, // Hide stack header, use tab nav's header
      }}
    >
      <Stack.Screen name="ConversationsMain" component={ConversationsScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="NewMessage" component={NewMessageScreen} options={{ presentation: 'modal', headerShown: false }} />
    </Stack.Navigator>
  );
}

function SwipeUpCreateButton({ customStyle, style, onPress, onOpenCreate, ...rest }: any) {
  const navigation = useNavigation();
  const { theme, isDark } = useTheme();
  const translateY = React.useRef(new Animated.Value(0)).current;

  const animateReset = () => {
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 120,
      friction: 12,
    }).start();
  };

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 6,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 6,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy < 0) {
          const offset = Math.max(-90, gestureState.dy);
          translateY.setValue(offset);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        const shouldNavigate = gestureState.dy < -60;
        animateReset();
        if (shouldNavigate) {
          if (typeof onOpenCreate === 'function') {
            onOpenCreate();
          } else {
            (navigation as any).navigate('Feed', { screen: 'CreatePost' });
          }
        } else {
          // Regular tap - trigger the default tab press (opens Create tab)
          if (typeof onOpenCreate === 'function') {
            onOpenCreate();
          } else if (typeof onPress === 'function') {
            onPress();
          } else {
            (navigation as any).navigate('Feed', { screen: 'CreatePost' });
          }
        }
      },
      onPanResponderTerminate: () => {
        animateReset();
      },
    })
  ).current;

  return (
    <Animated.View style={{ transform: [{ translateY }], alignItems: 'center', justifyContent: 'center' }}>
      <TouchableOpacity
        {...rest}
        activeOpacity={0.85}
        style={[styles.createButton, customStyle, style]}
            onPress={() => {
              if (typeof onOpenCreate === 'function') {
                onOpenCreate();
              } else if (typeof onPress === 'function') {
                onPress();
              } else {
                (navigation as any).navigate('Feed', { screen: 'CreatePost' });
              }
            }}
        {...panResponder.panHandlers}
      >
        <View
          pointerEvents="none"
          style={[
            styles.plusShadow,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)' },
          ]}
        />
        <Ionicons name="add" size={26} color={theme.colors.text} />
      </TouchableOpacity>
    </Animated.View>
  );
}

function AppNavigator() {
  const { theme, isDark } = useTheme();
  const { user, loading } = useAuth();
  const { showProfileSheet, setShowProfileSheet } = useProfileSheet();
  const { unreadCount } = useUnreadCount();

  // Create composer bottom sheet state
  const screenHeight = Dimensions.get('window').height;
  const openOffset = 64; // stop near top
  const sheetTranslateY = React.useRef(new Animated.Value(screenHeight)).current;
  const backdropOpacity = React.useRef(new Animated.Value(0)).current;
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const lastPressTimeRef = React.useRef(0);

  const openCreateSheet = React.useCallback(() => {
    setIsCreateOpen(true);
    Animated.parallel([
      Animated.timing(sheetTranslateY, { toValue: openOffset, duration: 260, useNativeDriver: true }),
      Animated.timing(backdropOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  }, [sheetTranslateY, backdropOpacity]);

  const closeCreateSheet = React.useCallback(() => {
    Animated.parallel([
      Animated.timing(sheetTranslateY, { toValue: screenHeight, duration: 240, useNativeDriver: true }),
      Animated.timing(backdropOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => setIsCreateOpen(false));
  }, [sheetTranslateY, backdropOpacity, screenHeight]);

  // Close sheet when post creation completes
  React.useEffect(() => {
    const unsub = eventBus.on('create:close-sheet', () => closeCreateSheet());
    return unsub;
  }, [closeCreateSheet]);

  const handleTabPress = React.useCallback((tabName: string, defaultHandler: () => void) => {
    const now = Date.now();
    const DOUBLE_PRESS_DELAY = 300; // milliseconds

    if (tabName === 'Feed' && (now - lastPressTimeRef.current < DOUBLE_PRESS_DELAY)) {
      eventBus.emit('feed:scroll-to-top');
    } else {
      defaultHandler();
    }
    lastPressTimeRef.current = now;
  }, []);

  const sheetPanResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) {
          sheetTranslateY.setValue(openOffset + g.dy);
        }
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.6) {
          closeCreateSheet();
        } else {
          Animated.timing(sheetTranslateY, { toValue: openOffset, duration: 180, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.timing(sheetTranslateY, { toValue: openOffset, duration: 180, useNativeDriver: true }).start();
      },
    })
  ).current;

  React.useEffect(() => {
    if (!user && showProfileSheet) {
      setShowProfileSheet(false);
    }
  }, [user, showProfileSheet, setShowProfileSheet]);

  const handleNavigate = React.useCallback(() => {
    setShowProfileSheet(false);
  }, [setShowProfileSheet]);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    <NavigationContainer>
      {user ? (
        <>
          <Tab.Navigator
            screenOptions={({ route, navigation }) => ({
              tabPress: (e) => {
                handleTabPress(route.name, e.defaultPrevented ? () => {} : e.press);
              },
          tabBarIcon: ({ focused, color, size }) => {
            if (route.name === 'Create') {
              return null;
            }

            let iconName: keyof typeof Ionicons.glyphMap;

            if (route.name === 'Feed') {
              iconName = focused ? 'home' : 'home-outline';
            } else if (route.name === 'Settings') {
              iconName = focused ? 'settings' : 'settings-outline';
            } else if (route.name === 'Leaderboard') {
              iconName = focused ? 'trophy' : 'trophy-outline';
            } else if (route.name === 'DMs') {
              iconName = focused ? 'mail' : 'mail-outline';
            } else {
              iconName = 'help-outline';
            }

            const icon = <Ionicons name={iconName} size={size} color={color} />;

            if (route.name === 'DMs' && unreadCount > 0) {
              return (
                <View style={{ position: 'relative' }}>
                  {icon}
                  <View
                    style={{
                      position: 'absolute',
                      right: -6,
                      top: -6,
                      backgroundColor: theme.colors.error || '#ff4444',
                      borderRadius: 10,
                      minWidth: 20,
                      height: 20,
                      paddingHorizontal: 6,
                      justifyContent: 'center',
                      alignItems: 'center',
                      borderWidth: 2,
                      borderColor: theme.colors.surface,
                    }}
                  >
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                  </View>
                </View>
              );
            }

            return icon;
          },
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.textSecondary,
          tabBarShowLabel: false,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            position: 'absolute',
            bottom: 30,
            left: 16,
            right: 16,
            height: 60,
            borderRadius: 24,
            paddingBottom: 8,
            paddingTop: 8,
            paddingHorizontal: 8,
            borderWidth: 1,
            borderColor: theme.colors.border,
            shadowColor: isDark ? '#000' : '#000',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: isDark ? 0.6 : 0.15,
            shadowRadius: 16,
            elevation: 12,
          },
          headerTransparent: true,
          headerBackground: () => null,
          headerStyle: {
            backgroundColor: 'transparent',
            elevation: 0,
            shadowOpacity: 0,
            borderBottomWidth: 0,
          },
          headerTintColor: theme.colors.text,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 18,
          },
          headerTitle: () => null,
          headerLeft: () => {
            // Show profile icon on main screens, back button on nested screens
            if (route.name === 'Feed') {
              return (
                <FeedHeaderLeft
                  route={route}
                  showProfileSheet={showProfileSheet}
                  setShowProfileSheet={setShowProfileSheet}
                  theme={theme}
                  user={user}
                  navigation={navigation}
                />
              );
            } else if (route.name === 'Settings' || route.name === 'Leaderboard') {
              // No header-left on Settings/Leaderboard
              return null;
            } else if (route.name === 'DMs') {
              // DMs has its own headerLeft handler
              return null;
            }
            return null;
          },
          headerRight: () => null,
        })}
      >
        <Tab.Screen
          name="Feed"
          component={FeedStack}
          options={{
            headerLeft: () => null, // Hide feed headerLeft
          }}
          listeners={({ navigation, route }) => ({
            tabPress: (e) => {
              // If we're already focused on this tab, scroll to top
              if (navigation.isFocused()) {
                eventBus.emit('feed:scroll-to-top');
              }
            },
          })}
        />
        <Tab.Screen name="Settings" component={SettingsScreen} />
        <Tab.Screen
          name="Create"
          component={CreatePostScreen}
          options={{
            tabBarLabel: '',
            tabBarButton: (props) => (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 }}>
                <SwipeUpCreateButton
                  {...props}
                  customStyle={{ backgroundColor: theme.colors.primary }}
                  onOpenCreate={openCreateSheet}
                />
              </View>
            ),
          }}
        />
        <Tab.Screen name="Leaderboard" component={LeaderboardScreen} />
        <Tab.Screen
          name="DMs"
          component={DMsStack}
          options={({ route, navigation }) => ({
            headerShown: true,
            headerTransparent: true,
            headerBackground: () => null,
            headerTitle: () => {
              const routeName = getFocusedRouteNameFromRoute(route) ?? 'ConversationsMain';
              if (routeName === 'Chat') {
                const otherUser = route.params?.otherUser; // Access otherUser from route params
                if (otherUser) {
                  return (
                    <View style={{ flexDirection: 'column', alignItems: 'center' }}>
                      <Text style={{ fontSize: 17, fontWeight: '600', color: theme.colors.text }}>
                        {otherUser.displayName}
                      </Text>
                      <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                        @{otherUser.username}
                      </Text>
                    </View>
                  );
                }
                return null;
              }
              return null;
            },
            headerLeft: () => {
              const routeName = getFocusedRouteNameFromRoute(route) ?? 'ConversationsMain';
              if (routeName === 'Chat') {
                // Simple back button for chat
                return null; // Removed back button, rely on swipe-to-go-back
              }
              // No back button on the main conversations list
              return (
                <DMsHeaderLeft
                  route={route}
                  showProfileSheet={showProfileSheet}
                  setShowProfileSheet={setShowProfileSheet}
                  theme={theme}
                  user={user}
                  navigation={navigation}
                />
              );
            },
            headerRight: () => {
              const routeName = getFocusedRouteNameFromRoute(route) ?? 'ConversationsMain';
              if (routeName === 'ConversationsMain') {
                return (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('DMs', { screen: 'NewMessage' })}
                    style={{ marginRight: 16 }}
                  >
                    <Ionicons name="create-outline" size={24} color={theme.colors.text} />
                  </TouchableOpacity>
                );
              }
              return null;
            }
          })}
        />
          </Tab.Navigator>
          <ProfileSidesheet
            visible={showProfileSheet}
            onClose={() => setShowProfileSheet(false)}
            onNavigate={handleNavigate}
          />
          {isCreateOpen && (
            <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.35)', opacity: backdropOpacity },
                ]}
              >
                <Pressable style={StyleSheet.absoluteFill} onPress={closeCreateSheet} />
              </Animated.View>
              <Animated.View
                style={{ position: 'absolute', left: 0, right: 0, height: screenHeight, transform: [{ translateY: sheetTranslateY }] }}
                {...sheetPanResponder.panHandlers}
              >
                <View
                  style={{
                    flex: 1,
                    backgroundColor: theme.colors.surface,
                    borderTopLeftRadius: 24,
                    borderTopRightRadius: 24,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                  }}
                >
                  <View style={{ alignItems: 'center', paddingVertical: 8 }}>
                    <View style={{ width: 48, height: 5, borderRadius: 3, backgroundColor: theme.colors.border }} />
                  </View>
                  <CreatePostScreen isSheet />
                </View>
              </Animated.View>
            </View>
          )}
        </>
      ) : (
        <AuthStack.Navigator
          screenOptions={{
            headerShown: false,
          }}
        >
          <AuthStack.Screen name="Onboarding" component={AccountScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
    </>
  );
}

const styles = StyleSheet.create({
  loginText: {
    fontSize: 16,
    fontWeight: '600',
  },
  createButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    height: 44,
    width: 44,
    backgroundColor: '#00ba7c',
    shadowColor: '#00ba7c',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  plusShadow: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    top: '50%',
    left: '50%',
    transform: [{ translateX: -17 }, { translateY: -13 }],
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 10,
  },
});

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <UnreadCountProvider>
            <ProfileSheetProvider>
              <AppNavigator />
            </ProfileSheetProvider>
          </UnreadCountProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

