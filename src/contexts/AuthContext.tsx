import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { apiClient } from '../utils/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  signup: (username: string, password: string, displayName?: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUserState: (updates: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = '@stackd_token';
const USER_KEY = '@stackd_user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const storedToken = await AsyncStorage.getItem(TOKEN_KEY);
      const storedUser = await AsyncStorage.getItem(USER_KEY);

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        apiClient.setToken(storedToken);
        // Verify token is still valid
        try {
          await refreshUser();
        } catch (error) {
          // Token invalid, clear storage
          await logout();
        }
      }
    } catch (error) {
      console.error('Error loading stored auth:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string) => {
    try {
      const response = await apiClient.login(username, password);
      await AsyncStorage.setItem(TOKEN_KEY, response.token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(response.user));
      setToken(response.token);
      setUser(response.user);
      apiClient.setToken(response.token);
    } catch (error: any) {
      throw new Error(error.message || 'Login failed');
    }
  };

  const signup = async (username: string, password: string, displayName?: string) => {
    try {
      const response = await apiClient.signup(username, password, displayName);
      await AsyncStorage.setItem(TOKEN_KEY, response.token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(response.user));
      setToken(response.token);
      setUser(response.user);
      apiClient.setToken(response.token);
    } catch (error: any) {
      throw new Error(error.message || 'Signup failed');
    }
  };

  const loginWithGoogle = async () => {
    try {
      const { signInWithGoogle } = await import('../utils/auth');
      const googleResult = await signInWithGoogle();

      if (!googleResult) {
        throw new Error('Google sign-in was cancelled');
      }

      const response = await apiClient.loginWithGoogle(googleResult.idToken);
      await AsyncStorage.setItem(TOKEN_KEY, response.token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(response.user));
      setToken(response.token);
      setUser(response.user);
      apiClient.setToken(response.token);
    } catch (error: any) {
      throw new Error(error.message || 'Google sign-in failed');
    }
  };

  const logout = async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    apiClient.setToken(null);
  };

  const updateUserState = (updates: Partial<User>) => {
    setUser(prev => {
      if (!prev) return null;
      const updated = { ...prev, ...updates };
      // Persist to storage
      AsyncStorage.setItem(USER_KEY, JSON.stringify(updated)).catch(err =>
        console.error('Failed to persist user update:', err)
      );
      return updated;
    });
  };

  const refreshUser = async () => {
    try {
      const response = await apiClient.getCurrentUser();
      const userData = response.user;

      // If user has BTC address, update net worth
      if (userData.btcAddress && userData.cryptoVerified) {
        try {
          const { calculateNetWorthFromBTC } = await import('../utils/bitcoin');
          const netWorth = await calculateNetWorthFromBTC(userData.btcAddress);
          // Update user net worth if it changed
          if (Math.abs(netWorth - (userData.netWorth || 0)) > 0.01) {
            await apiClient.updateUser(userData.id, { netWorth });
            // Refresh user data after update
            const updatedResponse = await apiClient.getCurrentUser();
            setUser(updatedResponse.user);
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(updatedResponse.user));
            return;
          }
        } catch (error) {
          console.error('Error updating net worth from BTC:', error);
          // Continue with existing user data if BTC update fails
        }
      }

      setUser(userData);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(userData));
    } catch (error) {
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, signup, loginWithGoogle, logout, refreshUser, updateUserState }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
