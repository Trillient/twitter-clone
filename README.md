# Stackd

A social media app for crypto and wealth enthusiasts built with React Native (Expo) and Node.js/TypeScript backend.

## Quick Start

1. **Backend**: `cd backend && npm install && docker-compose up -d`
2. **Frontend**: `npm install && npm start`

The backend runs on `http://localhost:3000` and uses MySQL in Docker.

## Configuration

### Environment Variables

**Backend** (`backend/.env`):
- Database credentials
- `JWT_SECRET` - Secret key for JWT tokens
- `GOOGLE_CLIENT_ID` - Google OAuth client ID (optional, for Google SSO)

**Frontend** (`.env`):
- `EXPO_PUBLIC_GOOGLE_CLIENT_ID` - Google OAuth client ID (for Android/backend)
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` - Google OAuth iOS client ID (required for iOS)

Copy `.env.example` files and configure as needed.

### Google SSO Setup

1. Create OAuth credentials in [Google Cloud Console](https://console.cloud.google.com/)
2. Create OAuth client IDs for:
   - Web application (for backend/Android)
   - iOS (Bundle ID: `com.stackd.app`)
3. Add client IDs to your `.env` files
4. For iOS development, use `npx expo run:ios` (required for custom URL schemes)

## Database

The database schema is automatically created when Docker starts. To reset:

```bash
cd backend
docker-compose down -v
docker-compose up -d
```
