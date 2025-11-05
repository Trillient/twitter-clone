#!/bin/bash
# Deployment script for Fly.io using values from .env
set -e

cd "$(dirname "$0")"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Stackd Backend Fly.io Deployment${NC}"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo -e "${RED}❌ Error: .env file not found${NC}"
    echo "Please create .env file first (copy from .env.example)"
    exit 1
fi

# Load .env file (skip comments and empty lines)
export $(grep -v '^#' .env | grep -v '^$' | xargs)

# Function to deploy MySQL
deploy_mysql() {
    set +e  # Disable exit on error for background process
    echo -e "${GREEN}[MySQL] Starting deployment...${NC}"
    if fly apps list 2>/dev/null | grep -q "stackd-mysql"; then
        echo "[MySQL] App exists..."
        if ! fly volumes list -a stackd-mysql 2>/dev/null | grep -q "iad"; then
            echo "[MySQL] Creating volume..."
            fly volumes create mysql_data -a stackd-mysql --size 10 --region iad --yes || echo "[MySQL] Volume may already exist"
        fi
        echo "[MySQL] Setting secrets..."
        fly secrets set -a stackd-mysql \
            MYSQL_ROOT_PASSWORD="${DB_PASSWORD}" \
            MYSQL_PASSWORD="${DB_PASSWORD}" \
            MYSQL_DATABASE="${DB_NAME}" \
            MYSQL_USER="${DB_USER}"
        echo "[MySQL] Deploying..."
        fly deploy -c fly.mysql.toml
        MYSQL_RESULT=$?
    else
        echo "[MySQL] Creating app..."
        fly apps create stackd-mysql --org stackd-803 || echo "[MySQL] App may already exist"
        echo "[MySQL] Creating volume..."
        fly volumes create mysql_data -a stackd-mysql --size 10 --region iad --yes || echo "[MySQL] Volume may already exist"
        echo "[MySQL] Setting secrets..."
        fly secrets set -a stackd-mysql \
            MYSQL_ROOT_PASSWORD="${DB_PASSWORD}" \
            MYSQL_PASSWORD="${DB_PASSWORD}" \
            MYSQL_DATABASE="${DB_NAME}" \
            MYSQL_USER="${DB_USER}"
        echo "[MySQL] Deploying..."
        fly deploy -c fly.mysql.toml
        MYSQL_RESULT=$?
    fi
    if [ $MYSQL_RESULT -eq 0 ]; then
        echo -e "${GREEN}[MySQL] ✅ Deployment complete!${NC}"
    else
        echo -e "${RED}[MySQL] ❌ Deployment failed!${NC}"
    fi
    exit $MYSQL_RESULT
}

# Function to deploy MinIO
deploy_minio() {
    set +e  # Disable exit on error for background process
    echo -e "${GREEN}[MinIO] Starting deployment...${NC}"
    if fly apps list 2>/dev/null | grep -q "stackd-minio"; then
        echo "[MinIO] App exists..."
        if ! fly volumes list -a stackd-minio 2>/dev/null | grep -q "iad"; then
            echo "[MinIO] Creating volume..."
            fly volumes create minio_data -a stackd-minio --size 10 --region iad --yes || echo "[MinIO] Volume may already exist"
        fi
        echo "[MinIO] Setting secrets..."
        fly secrets set -a stackd-minio \
            MINIO_ROOT_USER="${MINIO_ACCESS_KEY}" \
            MINIO_ROOT_PASSWORD="${MINIO_SECRET_KEY}"
        echo "[MinIO] Deploying..."
        fly deploy -c fly.minio.toml
        MINIO_RESULT=$?
    else
        echo "[MinIO] Creating app..."
        fly apps create stackd-minio --org stackd-803 || echo "[MinIO] App may already exist"
        echo "[MinIO] Creating volume..."
        fly volumes create minio_data -a stackd-minio --size 10 --region iad --yes || echo "[MinIO] Volume may already exist"
        echo "[MinIO] Setting secrets..."
        fly secrets set -a stackd-minio \
            MINIO_ROOT_USER="${MINIO_ACCESS_KEY}" \
            MINIO_ROOT_PASSWORD="${MINIO_SECRET_KEY}"
        echo "[MinIO] Deploying..."
        fly deploy -c fly.minio.toml
        MINIO_RESULT=$?
    fi
    if [ $MINIO_RESULT -eq 0 ]; then
        echo -e "${GREEN}[MinIO] ✅ Deployment complete!${NC}"
    else
        echo -e "${RED}[MinIO] ❌ Deployment failed!${NC}"
    fi
    exit $MINIO_RESULT
}

echo -e "${GREEN}Step 1: Deploying MySQL and MinIO services in parallel...${NC}"

# Deploy MySQL and MinIO in parallel
deploy_mysql &
MYSQL_PID=$!
deploy_minio &
MINIO_PID=$!

# Wait for both deployments to complete
wait $MYSQL_PID
MYSQL_EXIT=$?
wait $MINIO_PID
MINIO_EXIT=$?

# Check if either deployment failed
if [ $MYSQL_EXIT -ne 0 ] || [ $MINIO_EXIT -ne 0 ]; then
    echo -e "${RED}❌ One or more deployments failed!${NC}"
    [ $MYSQL_EXIT -ne 0 ] && echo -e "${RED}MySQL deployment failed${NC}"
    [ $MINIO_EXIT -ne 0 ] && echo -e "${RED}MinIO deployment failed${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}Step 2: Deploying Backend service...${NC}"

# Check if Backend app exists
if fly apps list 2>/dev/null | grep -q "stackd-backend"; then
    echo "Backend app exists..."
    # Use internal hostnames for inter-service communication
    MYSQL_HOST="${DB_HOST:-stackd-mysql.internal}"
    MINIO_HOST="${MINIO_ENDPOINT:-stackd-minio.internal}"
    
    # Ensure we're using internal hostnames
    if [[ ! "$MYSQL_HOST" == *.internal ]]; then
        MYSQL_HOST="stackd-mysql.internal"
        echo -e "${YELLOW}⚠️  Updated DB_HOST to use internal hostname: ${MYSQL_HOST}${NC}"
    fi
    
    if [[ ! "$MINIO_HOST" == *.internal ]]; then
        MINIO_HOST="stackd-minio.internal"
        echo -e "${YELLOW}⚠️  Updated MINIO_ENDPOINT to use internal hostname: ${MINIO_HOST}${NC}"
    fi
    
    echo "Setting Backend secrets from .env..."
    fly secrets set -a stackd-backend \
        DB_HOST="${MYSQL_HOST}" \
        DB_PORT="${DB_PORT:-3306}" \
        DB_USER="${DB_USER}" \
        DB_PASSWORD="${DB_PASSWORD}" \
        DB_NAME="${DB_NAME}" \
        MINIO_ENDPOINT="${MINIO_HOST}" \
        MINIO_PORT="${MINIO_PORT:-9000}" \
        MINIO_USE_SSL="${MINIO_USE_SSL:-false}" \
        MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY}" \
        MINIO_SECRET_KEY="${MINIO_SECRET_KEY}" \
        MINIO_BUCKET_NAME="${MINIO_BUCKET_NAME}" \
        MINIO_PUBLIC_URL="${MINIO_PUBLIC_URL}" \
        BACKEND_PUBLIC_URL="${BACKEND_PUBLIC_URL}" \
        JWT_SECRET="${JWT_SECRET}" \
        GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID}" \
        GOOGLE_IOS_CLIENT_ID="${GOOGLE_IOS_CLIENT_ID}"
    echo "Deploying Backend..."
    fly deploy -c fly.toml
else
    echo "Backend app doesn't exist, creating..."
    fly apps create stackd-backend --org stackd-803 || echo "App may already exist"
    
    # Use internal hostnames for inter-service communication
    MYSQL_HOST="${DB_HOST:-stackd-mysql.internal}"
    MINIO_HOST="${MINIO_ENDPOINT:-stackd-minio.internal}"
    
    # Ensure we're using internal hostnames
    if [[ ! "$MYSQL_HOST" == *.internal ]]; then
        MYSQL_HOST="stackd-mysql.internal"
        echo -e "${YELLOW}⚠️  Updated DB_HOST to use internal hostname: ${MYSQL_HOST}${NC}"
    fi
    
    if [[ ! "$MINIO_HOST" == *.internal ]]; then
        MINIO_HOST="stackd-minio.internal"
        echo -e "${YELLOW}⚠️  Updated MINIO_ENDPOINT to use internal hostname: ${MINIO_HOST}${NC}"
    fi
    
    echo "Setting Backend secrets from .env..."
    fly secrets set -a stackd-backend \
        DB_HOST="${MYSQL_HOST}" \
        DB_PORT="${DB_PORT:-3306}" \
        DB_USER="${DB_USER}" \
        DB_PASSWORD="${DB_PASSWORD}" \
        DB_NAME="${DB_NAME}" \
        MINIO_ENDPOINT="${MINIO_HOST}" \
        MINIO_PORT="${MINIO_PORT:-9000}" \
        MINIO_USE_SSL="${MINIO_USE_SSL:-false}" \
        MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY}" \
        MINIO_SECRET_KEY="${MINIO_SECRET_KEY}" \
        MINIO_BUCKET_NAME="${MINIO_BUCKET_NAME}" \
        MINIO_PUBLIC_URL="${MINIO_PUBLIC_URL}" \
        BACKEND_PUBLIC_URL="${BACKEND_PUBLIC_URL}" \
        JWT_SECRET="${JWT_SECRET}" \
        GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID}" \
        GOOGLE_IOS_CLIENT_ID="${GOOGLE_IOS_CLIENT_ID}"
    echo "Deploying Backend..."
    fly deploy -c fly.toml
fi

echo ""
echo -e "${GREEN}✅ Deployment complete!${NC}"
echo ""
echo -e "${YELLOW}Important next steps:${NC}"
echo "1. Configure MinIO bucket policy at ${MINIO_PUBLIC_URL}:9001"
echo "2. Check backend status: fly status -a stackd-backend"
echo "3. View backend logs: fly logs -a stackd-backend"
echo "4. Test API: curl https://stackd-backend.fly.dev/health"
