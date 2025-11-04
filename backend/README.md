# Backend

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and configure
3. Start services: `docker-compose up -d`

## API Endpoints

- `GET /health` - Health check
- `POST /api/auth/signup` - Sign up
- `POST /api/auth/login` - Login
- `POST /api/auth/google` - Google SSO login
- `GET /api/auth/me` - Get current user
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `GET /api/posts` - Get all posts
- `POST /api/posts` - Create post
- `POST /api/posts/:id/like` - Like/unlike post
- `GET /api/polls` - Get all polls
- `POST /api/polls` - Create poll
- `POST /api/polls/:id/vote` - Vote on poll

## Development

- Development: `npm run dev`
- Production: `npm run build && npm start`
