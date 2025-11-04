import * as AppleAuthentication from 'expo-apple-authentication';
import * as AuthSession from 'expo-auth-session';
import { User } from '../types';
import { Platform } from 'react-native';

export async function signInWithApple(): Promise<User | null> {
  if (Platform.OS !== 'ios') {
    throw new Error('Apple Sign In is only available on iOS');
  }

  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    // Generate a mock user from Apple credentials
    return {
      id: credential.user,
      username: credential.email?.split('@')[0] || 'user',
      displayName: credential.fullName?.givenName || 'User',
      netWorth: Math.floor(Math.random() * 1000000) + 50000,
      cryptoVerified: false,
    };
  } catch (error: any) {
    if (error.code === 'ERR_CANCELED') {
      return null;
    }
    throw error;
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    // Note: You'll need to configure Google OAuth credentials
    // For now, this is a placeholder implementation
    const discovery = {
      authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenEndpoint: 'https://oauth2.googleapis.com/token',
      revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
    };

    const request = new AuthSession.AuthRequest({
      clientId: 'YOUR_GOOGLE_CLIENT_ID', // Replace with actual client ID
      scopes: ['openid', 'profile', 'email'],
      responseType: AuthSession.ResponseType.Token,
      redirectUri: AuthSession.makeRedirectUri({ useProxy: true }),
    });

    const result = await request.promptAsync(discovery);

    if (result.type === 'success') {
      // In a real app, you'd fetch user info from Google's API
      // For now, return a mock user
      return {
        id: `google_${Date.now()}`,
        username: 'googleuser',
        displayName: 'Google User',
        netWorth: Math.floor(Math.random() * 1000000) + 50000,
        cryptoVerified: false,
      };
    }

    return null;
  } catch (error: any) {
    if (error.code === 'ERR_CANCELED') {
      return null;
    }
    throw error;
  }
}

