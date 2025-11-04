# Backend Development Guide

## Setup

1. Install dependencies:
```bash
cd backend
npm install
```

2. Copy environment file:
```bash
cp .env.example .env
```

3. Start Docker services:
```bash
docker-compose up -d
```

This will start:
- MySQL database on port 3306
- Backend API on port 3000

## Database Schema

The database schema is automatically created when MySQL starts for the first time via the `schema.sql` file.

## API Endpoints

### Users
- `GET /api/users` - Get all users (leaderboard)
- `GET /api/users/:id` - Get user by ID
- `POST /api/users` - Create user
- `PUT /api/users/:id` - Update user

### Posts
- `GET /api/posts` - Get all posts
- `GET /api/posts/:id` - Get post by ID
- `POST /api/posts` - Create post
- `POST /api/posts/:id/like` - Like/unlike post

### Polls
- `GET /api/polls` - Get all polls
- `GET /api/polls/:id` - Get poll by ID
- `POST /api/polls` - Create poll
- `POST /api/polls/:id/vote` - Vote on poll

### Health Check
- `GET /health` - Check server status

## Development

Run in development mode:
```bash
npm run dev
```

Build for production:
```bash
npm run build
npm start
```

## Docker Commands

Start services:
```bash
docker-compose up -d
```

View logs:
```bash
docker-compose logs -f backend
docker-compose logs -f mysql
```

Stop services:
```bash
docker-compose down
```

Stop and remove volumes (deletes database):
```bash
docker-compose down -v
```
