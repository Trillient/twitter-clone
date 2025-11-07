#!/bin/bash
# Deployment script for Fly.io - Unified instance (MySQL, MinIO, Backend)
set -e

cd "$(dirname "$0")"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Stackd Unified Instance Fly.io Deployment${NC}"
echo -e "${YELLOW}Running MySQL, MinIO, and Backend on a single 10GB instance${NC}"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo -e "${RED}❌ Error: .env file not found${NC}"
    echo "Please create .env file first (copy from .env.example)"
    exit 1
fi

# Load .env file (skip comments and empty lines)
export $(grep -v '^#' .env | grep -v '^$' | xargs)

# Check if Backend app exists
if fly apps list 2>/dev/null | grep -q "stackd-backend"; then
    echo "Backend app exists..."
    
    # Create shared volume if it doesn't exist
    if ! fly volumes list -a stackd-backend 2>/dev/null | grep -q "shared_data"; then
        echo "Creating shared volume (10GB)..."
        fly volumes create shared_data -a stackd-backend --size 10 --region iad --yes || echo "Volume may already exist"
    fi
    
    # Ensure volume is unattached (required for Fly.io to attach it during deployment)
    VOLUME_ID=$(fly volumes list -a stackd-backend 2>/dev/null | grep shared_data | awk '{print $1}' | head -1)
    if [ ! -z "$VOLUME_ID" ]; then
        echo "Found volume: $VOLUME_ID"
    fi
    
    echo "Setting secrets from .env..."
    # Use localhost since everything runs in the same container
    fly secrets set -a stackd-backend \
        DB_HOST="localhost" \
        DB_PORT="${DB_PORT:-3306}" \
        DB_USER="${DB_USER}" \
        DB_PASSWORD="${DB_PASSWORD}" \
        DB_NAME="${DB_NAME}" \
        MYSQL_DATABASE="${DB_NAME}" \
        MYSQL_USER="${DB_USER}" \
        MYSQL_PASSWORD="${DB_PASSWORD}" \
        MYSQL_ROOT_PASSWORD="${DB_PASSWORD}" \
        MINIO_ENDPOINT="localhost" \
        MINIO_PORT="${MINIO_PORT:-9000}" \
        MINIO_USE_SSL="${MINIO_USE_SSL:-false}" \
        MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY}" \
        MINIO_SECRET_KEY="${MINIO_SECRET_KEY}" \
        MINIO_ROOT_USER="${MINIO_ACCESS_KEY}" \
        MINIO_ROOT_PASSWORD="${MINIO_SECRET_KEY}" \
        MINIO_BUCKET_NAME="${MINIO_BUCKET_NAME}" \
        MINIO_PUBLIC_URL="${MINIO_PUBLIC_URL}" \
        BACKEND_PUBLIC_URL="${BACKEND_PUBLIC_URL}" \
        JWT_SECRET="${JWT_SECRET}" \
        GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID}" \
        GOOGLE_IOS_CLIENT_ID="${GOOGLE_IOS_CLIENT_ID}"
    
    echo "Deploying unified instance..."
    fly deploy -c fly.toml
else
    echo "Backend app doesn't exist, creating..."
    fly apps create stackd-backend --org stackd-803 || echo "App may already exist"
    
    # Create shared volume
    echo "Creating shared volume (10GB)..."
    fly volumes create shared_data -a stackd-backend --size 10 --region iad --yes || echo "Volume may already exist"
    
    echo "Setting secrets from .env..."
    # Use localhost since everything runs in the same container
    fly secrets set -a stackd-backend \
        DB_HOST="localhost" \
        DB_PORT="${DB_PORT:-3306}" \
        DB_USER="${DB_USER}" \
        DB_PASSWORD="${DB_PASSWORD}" \
        DB_NAME="${DB_NAME}" \
        MYSQL_DATABASE="${DB_NAME}" \
        MYSQL_USER="${DB_USER}" \
        MYSQL_PASSWORD="${DB_PASSWORD}" \
        MYSQL_ROOT_PASSWORD="${DB_PASSWORD}" \
        MINIO_ENDPOINT="localhost" \
        MINIO_PORT="${MINIO_PORT:-9000}" \
        MINIO_USE_SSL="${MINIO_USE_SSL:-false}" \
        MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY}" \
        MINIO_SECRET_KEY="${MINIO_SECRET_KEY}" \
        MINIO_ROOT_USER="${MINIO_ACCESS_KEY}" \
        MINIO_ROOT_PASSWORD="${MINIO_SECRET_KEY}" \
        MINIO_BUCKET_NAME="${MINIO_BUCKET_NAME}" \
        MINIO_PUBLIC_URL="${MINIO_PUBLIC_URL}" \
        BACKEND_PUBLIC_URL="${BACKEND_PUBLIC_URL}" \
        JWT_SECRET="${JWT_SECRET}" \
        GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID}" \
        GOOGLE_IOS_CLIENT_ID="${GOOGLE_IOS_CLIENT_ID}"
    
    echo "Deploying unified instance..."
    fly deploy -c fly.toml
fi

echo ""
echo -e "${GREEN}✅ Deployment complete!${NC}"
echo ""
echo -e "${YELLOW}Important next steps:${NC}"
echo "1. Configure MinIO bucket policy at ${MINIO_PUBLIC_URL}:9001"
echo "2. Check backend status: fly status -a stackd-backend"
echo "3. View backend logs: fly logs -a stackd-backend"
echo "4. View MySQL logs: fly ssh console -a stackd-backend -C 'tail -f /var/log/mysql/*.log'"
echo "5. View MinIO logs: fly ssh console -a stackd-backend -C 'tail -f /var/log/minio/*.log'"
echo "6. Test API: curl https://stackd-backend.fly.dev/health"
echo ""
echo -e "${BLUE}Note: All services (MySQL, MinIO, Backend) run on a single instance with 2GB shared memory.${NC}"
echo -e "${BLUE}Data is stored in the shared_data volume (10GB) at /data/mysql and /data/minio${NC}"