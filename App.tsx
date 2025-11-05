import React from 'react';
import { NavigationContainer, getFocusedRouteNameFromRoute, useNavigation, CommonActions } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, TouchableOpacity, Image } from 'react-native';

import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { ProfileSheetProvider, useProfileSheet } from './src/contexts/ProfileSheetContext';
import { UnreadCountProvider, useUnreadCount } from './src/contexts/UnreadCountContext';
import MainFeedScreen from './src/screens/MainFeedScreen';
import PollsScreen from './src/screens/PollsScreen';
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

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Component for the Feed header left button
function FeedHeaderLeft({ route, showProfileSheet, setShowProfileSheet, theme, user }: any) {
  const navigation = useNavigation();
  const routeName = getFocusedRouteNameFromRoute(route) ?? 'FeedMain';

  if (routeName === 'FeedMain') {
    if (!user) {
      // Show Login button when not authenticated
      return (
        <TouchableOpacity
          onPress={() => {
            navigation.dispatch(
              CommonActions.navigate({
                name: 'Feed',
                params: {
                  screen: 'Account',
                },
              })
            );
          }}
          style={{ marginLeft: 16 }}
        >
          <Text style={[styles.loginText, { color: theme.colors.primary }]}>Login</Text>
        </TouchableOpacity>
      );
    }
    return (
      <TouchableOpacity
        onPress={() => setShowProfileSheet(true)}
        style={{ marginLeft: 16 }}
      >
        {user.avatar ? (
          <Image source={{ uri: user.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} />
        ) : (
          <View style={{ width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: '#888' }}>
            <Ionicons name="person" size={20} color="#fff" />
          </View>
        )}
      </TouchableOpacity>
    );
  } else {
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
function DMsHeaderLeft({ route, showProfileSheet, setShowProfileSheet, theme, user }: any) {
  const navigation = useNavigation();
  const routeName = getFocusedRouteNameFromRoute(route) ?? 'ConversationsMain';

  if (routeName === 'ConversationsMain') {
    if (!user) {
      // Show Login button when not authenticated
      return (
        <TouchableOpacity
          onPress={() => {
            navigation.dispatch(
              CommonActions.navigate({
                name: 'Feed',
                params: {
                  screen: 'Account',
                },
              })
            );
          }}
          style={{ marginLeft: 16 }}
        >
          <Text style={[styles.loginText, { color: theme.colors.primary }]}>Login</Text>
        </TouchableOpacity>
      );
    }
    // Show profile icon on main conversations screen
    return (
      <TouchableOpacity
        onPress={() => setShowProfileSheet(true)}
        style={{ marginLeft: 16 }}
      >
        {user.avatar ? (
          <Image source={{ uri: user.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} />
        ) : (
          <View style={{ width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: '#888' }}>
            <Ionicons name="person" size={20} color="#fff" />
          </View>
        )}
      </TouchableOpacity>
    );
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
        headerShown: false, // Hide all stack headers, use tab header instead
      }}
    >
      <Stack.Screen name="ConversationsMain" component={ConversationsScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
    </Stack.Navigator>
  );
}

function AppNavigator() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { showProfileSheet, setShowProfileSheet } = useProfileSheet();
  const { unreadCount } = useUnreadCount();

  const handleNavigate = React.useCallback((screen: string) => {
    // Navigation will be handled by the screens themselves via the context
    setShowProfileSheet(false);
  }, [setShowProfileSheet]);

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route, navigation }) => ({
          tabBarIcon: ({ focused, color, size }) => {
            let iconName: keyof typeof Ionicons.glyphMap;

            if (route.name === 'Feed') {
              iconName = focused ? 'home' : 'home-outline';
            } else if (route.name === 'Polls') {
              iconName = focused ? 'bar-chart' : 'bar-chart-outline';
            } else if (route.name === 'Create') {
              iconName = 'add-circle';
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
                  <View style={{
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
                    borderColor: theme.colors.tabBar || '#fff',
                  }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                  </View>
                </View>
              );
            }
            
            return icon;
          },
          tabBarActiveTintColor: theme.colors.tabBarActive,
          tabBarInactiveTintColor: theme.colors.tabBarInactive,
          tabBarStyle: {
            backgroundColor: theme.colors.tabBar,
            borderTopColor: theme.colors.border,
          },
          headerStyle: {
            backgroundColor: theme.colors.background,
          },
          headerTintColor: theme.colors.text,
          headerTitleStyle: {
            fontWeight: 'bold',
          },
          headerTitle: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: '#00ba7c', fontSize: 20, fontWeight: 'bold' }}>$$$</Text>
            </View>
          ),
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
                />
              );
            } else if (route.name === 'Polls' || route.name === 'Leaderboard') {
              // Show Login button when not authenticated, profile icon when authenticated
              if (!user) {
                return (
                  <TouchableOpacity
                    onPress={() => {
                      navigation.dispatch(
                        CommonActions.navigate({
                          name: 'Feed',
                          params: {
                            screen: 'Account',
                          },
                        })
                      );
                    }}
                    style={{ marginLeft: 16 }}
                  >
                    <Text style={[styles.loginText, { color: theme.colors.primary }]}>Login</Text>
                  </TouchableOpacity>
                );
              }
              return (
                <TouchableOpacity
                  onPress={() => setShowProfileSheet(true)}
                  style={{ marginLeft: 16 }}
                >
                  {user.avatar ? (
                    <Image source={{ uri: user.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} />
                  ) : (
                    <View style={{ width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: '#888' }}>
                      <Ionicons name="person" size={20} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            } else if (route.name === 'DMs') {
              // DMs has its own headerLeft handler
              return null;
            }
            return null;
          },
        })}
      >
        <Tab.Screen name="Feed" component={FeedStack} />
        <Tab.Screen name="Polls" component={PollsScreen} />
        <Tab.Screen
          name="Create"
          component={CreatePostScreen}
          options={{
            tabBarLabel: '',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="add-circle" size={size + 4} color={color} />
            ),
            tabBarButton: (props) => (
              <TouchableOpacity
                {...props}
                style={[
                  props.style,
                  {
                    justifyContent: 'center',
                    alignItems: 'center',
                    paddingTop: 8,
                  },
                ]}
              />
            ),
          }}
        />
        <Tab.Screen name="Leaderboard" component={LeaderboardScreen} />
        <Tab.Screen
          name="DMs"
          component={DMsStack}
          options={({ route }) => ({
            headerLeft: () => (
              <DMsHeaderLeft
                route={route}
                showProfileSheet={showProfileSheet}
                setShowProfileSheet={setShowProfileSheet}
                theme={theme}
                user={user}
              />
            ),
          })}
        />
      </Tab.Navigator>
      <ProfileSidesheet
        visible={showProfileSheet}
        onClose={() => setShowProfileSheet(false)}
        onNavigate={handleNavigate}
      />
    </NavigationContainer>
  );
}

const styles = {
  loginText: {
    fontSize: 16,
    fontWeight: '600',
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <UnreadCountProvider>
            <ProfileSheetProvider>
              <AppNavigator />
              <StatusBar style="light" />
            </ProfileSheetProvider>
          </UnreadCountProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

