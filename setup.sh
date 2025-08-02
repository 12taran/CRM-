#!/bin/bash

# Company Operations System - Complete Setup Script
# This script sets up the entire system from scratch

set -e  # Exit on any error

echo "🏢 Company Operations System - Complete Setup"
echo "=============================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Check if running as root
if [ "$EUID" -eq 0 ]; then
    print_error "Please don't run this script as root"
    exit 1
fi

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo "🔍 Checking Prerequisites..."
echo ""

# Check Node.js
if command_exists node; then
    NODE_VERSION=$(node --version)
    print_status "Node.js found: $NODE_VERSION"
else
    print_error "Node.js not found. Please install Node.js (v14 or higher)"
    echo "Visit: https://nodejs.org/"
    exit 1
fi

# Check npm
if command_exists npm; then
    NPM_VERSION=$(npm --version)
    print_status "npm found: $NPM_VERSION"
else
    print_error "npm not found. Please install npm"
    exit 1
fi

# Check PostgreSQL
if command_exists psql; then
    PSQL_VERSION=$(psql --version | head -n1)
    print_status "PostgreSQL found: $PSQL_VERSION"
else
    print_error "PostgreSQL not found. Please install PostgreSQL"
    echo "Ubuntu/Debian: sudo apt-get install postgresql postgresql-contrib"
    echo "CentOS/RHEL: sudo yum install postgresql-server postgresql-contrib"
    echo "macOS: brew install postgresql"
    exit 1
fi

# Check if PostgreSQL service is running
if systemctl is-active --quiet postgresql 2>/dev/null || pgrep -x postgres >/dev/null; then
    print_status "PostgreSQL service is running"
else
    print_warning "PostgreSQL service might not be running"
    echo "Try: sudo systemctl start postgresql"
fi

echo ""
echo "🗄️  Setting up Database..."
echo ""

# Database configuration
DB_NAME="company_ops"
DB_USER="company_user"
DB_PASSWORD="password123"
DB_HOST="localhost"
DB_PORT="5432"

# Create database and user
print_info "Creating database and user..."

# Check if database exists
if sudo -u postgres psql -lqt | cut -d \| -f 1 | grep -qw $DB_NAME; then
    print_warning "Database '$DB_NAME' already exists"
else
    sudo -u postgres createdb $DB_NAME
    print_status "Database '$DB_NAME' created"
fi

# Check if user exists
if sudo -u postgres psql -t -c '\du' | cut -d \| -f 1 | grep -qw $DB_USER; then
    print_warning "User '$DB_USER' already exists"
else
    sudo -u postgres createuser $DB_USER
    print_status "User '$DB_USER' created"
fi

# Set password and permissions
sudo -u postgres psql -c "ALTER USER $DB_USER WITH PASSWORD '$DB_PASSWORD';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;"
print_status "Database permissions configured"

# Run database schema
if [ -f "database/schema.sql" ]; then
    print_info "Setting up database schema..."
    PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/schema.sql
    print_status "Database schema created"
else
    print_error "Database schema file not found: database/schema.sql"
    exit 1
fi

# Run sample data
if [ -f "database/sample_data.sql" ]; then
    print_info "Loading sample data..."
    PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/sample_data.sql
    print_status "Sample data loaded"
else
    print_warning "Sample data file not found: database/sample_data.sql"
fi

echo ""
echo "📦 Installing Dependencies..."
echo ""

# Install backend dependencies
if [ -d "backend" ]; then
    print_info "Installing backend dependencies..."
    cd backend
    npm install
    print_status "Backend dependencies installed"
    cd ..
else
    print_error "Backend directory not found"
    exit 1
fi

# Install frontend dependencies
if [ -d "frontend" ]; then
    print_info "Installing frontend dependencies..."
    cd frontend
    npm install
    print_status "Frontend dependencies installed"
    cd ..
else
    print_error "Frontend directory not found"
    exit 1
fi

echo ""
echo "⚙️  Creating Configuration Files..."
echo ""

# Create backend .env file
cat > backend/.env << EOF
PORT=3001
DB_HOST=$DB_HOST
DB_PORT=$DB_PORT
DB_NAME=$DB_NAME
DB_USER=$DB_USER
DB_PASSWORD=$DB_PASSWORD
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
NODE_ENV=development
EOF
print_status "Backend configuration created"

# Create frontend .env file
cat > frontend/.env << EOF
REACT_APP_API_URL=http://localhost:3001
PORT=3002
BROWSER=none
EOF
print_status "Frontend configuration created"

# Create uploads directory
mkdir -p backend/uploads/avatars
mkdir -p backend/uploads/receipts
print_status "Upload directories created"

echo ""
echo "🧪 Testing Database Connection..."
echo ""

# Test database connection
if PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT 1;" >/dev/null 2>&1; then
    print_status "Database connection successful"
else
    print_error "Database connection failed"
    exit 1
fi

echo ""
echo "🎉 Setup Complete!"
echo ""
echo "📋 Setup Summary:"
echo "=================="
echo "✅ Database: $DB_NAME created and configured"
echo "✅ User: $DB_USER with full permissions"
echo "✅ Backend: Dependencies installed, configured"
echo "✅ Frontend: Dependencies installed, configured"
echo "✅ Upload directories: Created"
echo ""
echo "🚀 Next Steps:"
echo "=============="
echo "1. Start the system:"
echo "   ./start.sh"
echo ""
echo "2. Or start manually:"
echo "   Backend:  cd backend && node server-simple.js"
echo "   Frontend: cd frontend && PORT=3002 npm start"
echo ""
echo "3. Access the application:"
echo "   🌐 Frontend: http://localhost:3002"
echo "   🔧 Backend:  http://localhost:3001"
echo ""
echo "🔐 Default Login Credentials:"
echo "============================="
echo "👑 Admin:  admin / password123"
echo "👤 User:   john.doe / password123"
echo "👤 User:   jane.smith / password123"
echo ""
echo "📝 Create your own account using the registration page!"
echo ""
print_status "Setup completed successfully! Run './start.sh' to start the system."
