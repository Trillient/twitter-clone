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

export async function signInWithGoogle(): Promise<{ idToken: string } | null> {
  try {
    // You need to set up Google OAuth credentials in your Google Cloud Console
    // For Expo, you'll need to configure the client ID in app.json/app.config.js
    const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID';

    if (GOOGLE_CLIENT_ID === 'YOUR_GOOGLE_CLIENT_ID') {
      throw new Error('Google OAuth client ID not configured. Please set EXPO_PUBLIC_GOOGLE_CLIENT_ID in your environment variables.');
    }

    const discovery = {
      authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenEndpoint: 'https://oauth2.googleapis.com/token',
      revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
    };

    // Platform-specific configuration
    let redirectUri: string;
    let clientId: string = GOOGLE_CLIENT_ID;

    if (Platform.OS === 'ios') {
      // For iOS: MUST use iOS client ID (web client ID doesn't work with custom schemes)
      // Google iOS OAuth doesn't validate redirect URIs when using iOS client ID
      const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

      if (!iosClientId) {
        throw new Error(
          'iOS OAuth client ID required for iOS!\n' +
          '1. Go to Google Cloud Console → Credentials\n' +
          '2. Create OAuth client ID → iOS\n' +
          '3. Bundle ID: com.stackd.app\n' +
          '4. Copy the iOS client ID\n' +
          '5. Add to .env: EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your-ios-client-id'
        );
      }

      clientId = iosClientId;
      // For iOS with iOS client ID, Google doesn't validate redirect URI
      // Use bundle identifier format (just the bundle ID)
      redirectUri = 'com.stackd.app:';
    } else {
      // For Android/Web: Use custom scheme
      redirectUri = AuthSession.makeRedirectUri({
        scheme: 'com.stackd.app',
        path: 'oauth',
      });
    }

    // Use authorization code flow with PKCE
    // Let AuthRequest handle PKCE automatically - it generates code_verifier internally
    const request = new AuthSession.AuthRequest({
      clientId: clientId, // Use platform-specific client ID
      scopes: ['openid', 'profile', 'email'],
      responseType: AuthSession.ResponseType.Code,
      redirectUri,
      // PKCE is enabled by default for code flow
    });

    const result = await request.promptAsync(discovery);

    if (result.type === 'success' && result.params.code) {
      // Get code_verifier from AuthRequest's internal state
      let codeVerifier: string | undefined;

      // Method 1: Try common property names
      const requestAny = request as any;
      const possibleKeys = [
        '_codeVerifier',
        'codeVerifier',
        '_verifier',
        'verifier',
        'code_verifier',
        '_codeVerifierValue',
        'pkceCodeVerifier'
      ];

      for (const key of possibleKeys) {
        if (requestAny[key]) {
          codeVerifier = requestAny[key];
          break;
        }
      }

      // Method 2: Check if it's in the result object
      if (!codeVerifier && (result as any).codeVerifier) {
        codeVerifier = (result as any).codeVerifier;
      }

      // Method 3: Try to access through getter or method
      if (!codeVerifier && typeof requestAny.getCodeVerifier === 'function') {
        codeVerifier = requestAny.getCodeVerifier();
      }

      // Exchange authorization code for tokens
      const tokenParams: any = {
        client_id: clientId,
        code: result.params.code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      };

      // Add code_verifier if we found it
      if (codeVerifier) {
        tokenParams.code_verifier = codeVerifier;
      }

      const tokenResponse = await fetch(discovery.tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(tokenParams).toString(),
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        throw new Error(`Failed to exchange authorization code: ${errorText}`);
      }

      const tokens = await tokenResponse.json();

      if (tokens.id_token) {
        return { idToken: tokens.id_token };
      } else {
        throw new Error('No ID token received from Google');
      }
    }

    if (result.type === 'error') {
      throw new Error(result.error?.message || 'Authentication failed');
    }

    return null;
  } catch (error: any) {
    if (error.code === 'ERR_CANCELED') {
      return null;
    }
    throw error;
  }
}

