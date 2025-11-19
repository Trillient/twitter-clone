#!/bin/bash
set -e

# Ensure data directories exist
mkdir -p /data/mysql /data/minio

# Set proper permissions
chown -R mysql:mysql /data/mysql

# Initialize MySQL if needed (only if database doesn't exist)
if [ ! -d "/data/mysql/mysql" ]; then
    echo "Initializing MySQL database..."
    # Use mariadb-install-db for MariaDB (Debian's default-mysql-server)
    mariadb-install-db --datadir=/data/mysql --user=mysql --skip-test-db
    
    # Start MySQL temporarily to set root password
    echo "Starting MySQL for initialization..."
    mkdir -p /run/mysqld
    chown mysql:mysql /run/mysqld
    mysqld_safe --user=mysql --datadir=/data/mysql --skip-networking --socket=/run/mysqld/mysqld.sock &
    MYSQL_PID=$!
    
    # Wait for MySQL to be ready (with timeout)
    echo "Waiting for MySQL to start..."
    TIMEOUT=30
    COUNT=0
    while [ $COUNT -lt $TIMEOUT ]; do
        # Check if socket file exists
        if [ -S /run/mysqld/mysqld.sock ]; then
            # Try to ping MySQL
            if mysqladmin ping -u root --socket=/run/mysqld/mysqld.sock --silent 2>/dev/null; then
                echo "MySQL is ready"
                break
            fi
        fi
        sleep 1
        COUNT=$((COUNT + 1))
    done
    
    if [ $COUNT -eq $TIMEOUT ]; then
        echo "ERROR: MySQL failed to start within $TIMEOUT seconds"
        kill $MYSQL_PID 2>/dev/null || true
        exit 1
    fi
    
    # Set root password and create database/user
    echo "Setting up MySQL database and user..."
    mysql -u root --socket=/run/mysqld/mysqld.sock <<EOF
ALTER USER 'root'@'localhost' IDENTIFIED BY '${MYSQL_ROOT_PASSWORD:-${MYSQL_PASSWORD}}';
CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE:-stackd_db}\`;
CREATE USER IF NOT EXISTS '${MYSQL_USER:-stackd}'@'%' IDENTIFIED BY '${MYSQL_PASSWORD}';
GRANT ALL PRIVILEGES ON \`${MYSQL_DATABASE:-stackd_db}\`.* TO '${MYSQL_USER:-stackd}'@'%';
FLUSH PRIVILEGES;
EOF
    
    # Import schema if exists
    if [ -f "/docker-entrypoint-initdb.d/schema.sql" ]; then
        echo "Importing schema..."
        mysql -u root --password="${MYSQL_ROOT_PASSWORD:-${MYSQL_PASSWORD}}" --socket=/run/mysqld/mysqld.sock ${MYSQL_DATABASE:-stackd_db} < /docker-entrypoint-initdb.d/schema.sql || true
        echo "Schema imported"
    fi
    
    # Stop MySQL - supervisor will start it
    echo "Stopping MySQL (supervisor will restart it)..."
    mysqladmin shutdown -u root --password="${MYSQL_ROOT_PASSWORD:-${MYSQL_PASSWORD}}" --socket=/run/mysqld/mysqld.sock 2>/dev/null || kill $MYSQL_PID 2>/dev/null || true
    wait $MYSQL_PID 2>/dev/null || true
    sleep 2
fi

# Start supervisor (which will start all services)
echo "Starting supervisor..."
exec /usr/bin/supervisord -c /etc/supervisor/conf.d/supervisord.conf