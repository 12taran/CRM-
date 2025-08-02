# 🚀 Company Operations System - Deployment Guide

This guide will help you deploy the Company Operations Management System from GitHub to any server or local machine.

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v14 or higher) - [Download](https://nodejs.org/)
- **PostgreSQL** (v12 or higher) - [Download](https://www.postgresql.org/download/)
- **Git** - [Download](https://git-scm.com/downloads)
- **npm** (comes with Node.js)

## 🔧 Quick Deployment (Automated)

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/company-ops-system.git
cd company-ops-system
```

### 2. Run Automated Setup
```bash
# Make setup script executable
chmod +x setup.sh

# Run complete setup (this will handle everything)
./setup.sh
```

### 3. Start the System
```bash
# Start both frontend and backend
./start.sh
```

### 4. Access the Application
- **Frontend**: http://localhost:3002
- **Backend API**: http://localhost:3001
- **Login**: admin / password123

## 🛠️ Manual Deployment

If you prefer to set up manually or the automated script doesn't work:

### Step 1: Database Setup

#### Install PostgreSQL
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install postgresql postgresql-contrib

# CentOS/RHEL
sudo yum install postgresql-server postgresql-contrib

# macOS
brew install postgresql
```

#### Create Database and User
```bash
# Switch to postgres user
sudo -u postgres psql

# Create database and user
CREATE DATABASE company_ops;
CREATE USER company_user WITH PASSWORD 'password123';
GRANT ALL PRIVILEGES ON DATABASE company_ops TO company_user;
\q
```

#### Run Database Schema
```bash
# Navigate to project directory
cd company-ops-system

# Run schema
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops -f database/schema.sql

# Run sample data
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops -f database/sample_data.sql
```

### Step 2: Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Create environment file
cat > .env << EOF
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=company_ops
DB_USER=company_user
DB_PASSWORD=password123
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
NODE_ENV=development
EOF

# Create upload directories
mkdir -p uploads/avatars
mkdir -p uploads/receipts

# Start backend
node server-simple.js
```

### Step 3: Frontend Setup

```bash
# Open new terminal and navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Create environment file
cat > .env << EOF
REACT_APP_API_URL=http://localhost:3001
PORT=3002
BROWSER=none
EOF

# Start frontend
PORT=3002 npm start
```

## 🌐 Production Deployment

### Environment Configuration

#### Backend Production Environment
```env
PORT=3001
DB_HOST=your-production-db-host
DB_PORT=5432
DB_NAME=company_ops_prod
DB_USER=company_user_prod
DB_PASSWORD=your-secure-password
JWT_SECRET=your-super-secure-jwt-secret-key
NODE_ENV=production
```

#### Frontend Production Environment
```env
REACT_APP_API_URL=https://your-api-domain.com
PORT=3002
```

### Build for Production

#### Frontend Build
```bash
cd frontend
npm run build
```

#### Backend with Process Manager
```bash
# Install PM2 globally
npm install -g pm2

# Start backend with PM2
cd backend
pm2 start server-simple.js --name "company-ops-backend"

# Save PM2 configuration
pm2 save
pm2 startup
```

### Nginx Configuration (Optional)

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        root /path/to/company-ops-system/frontend/build;
        index index.html index.htm;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 🐳 Docker Deployment

### Using Docker Compose
```bash
# Start with Docker Compose
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

### Manual Docker Build
```bash
# Build backend
cd backend
docker build -t company-ops-backend .

# Build frontend
cd ../frontend
docker build -t company-ops-frontend .

# Run containers
docker run -d --name company-ops-db postgres:13
docker run -d --name company-ops-backend -p 3001:3001 company-ops-backend
docker run -d --name company-ops-frontend -p 3002:3002 company-ops-frontend
```

## 🧪 Testing the Deployment

### Automated Tests
```bash
# Run all tests
./test-full-system.sh

# Test user flow
./test-user-flow.sh

# Test integration
./test-integration.sh
```

### Manual Testing Checklist

- [ ] Backend health check: `curl http://localhost:3001/health`
- [ ] Frontend loads: Visit `http://localhost:3002`
- [ ] Admin login works: `admin / password123`
- [ ] User login works: `john.doe / password123`
- [ ] Admin can see all data
- [ ] User can see only own data
- [ ] Admin can approve/reject requests
- [ ] File uploads work
- [ ] Registration works

## 🔧 Troubleshooting

### Common Issues

#### Database Connection Error
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Start PostgreSQL
sudo systemctl start postgresql

# Check database exists
sudo -u postgres psql -l | grep company_ops
```

#### Port Already in Use
```bash
# Check what's using the port
lsof -i :3001
lsof -i :3002

# Kill processes
kill -9 <PID>
```

#### Permission Errors
```bash
# Fix file permissions
chmod +x setup.sh start.sh stop.sh

# Fix upload directory permissions
chmod 755 backend/uploads
chmod 755 backend/uploads/avatars
chmod 755 backend/uploads/receipts
```

#### Frontend Build Errors
```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Log Files

Check these log files for debugging:
- `backend.log` - Backend server logs
- `frontend.log` - Frontend build logs
- PostgreSQL logs (location varies by OS)

### Environment Variables

Ensure all environment variables are set correctly:
```bash
# Check backend environment
cd backend && cat .env

# Check frontend environment
cd frontend && cat .env
```

## 📊 Monitoring

### Health Checks
```bash
# Backend health
curl http://localhost:3001/health

# Database connection
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops -c "SELECT 1;"
```

### Performance Monitoring
```bash
# Check process status
ps aux | grep node

# Check memory usage
free -h

# Check disk space
df -h
```

## 🔄 Updates and Maintenance

### Updating the System
```bash
# Pull latest changes
git pull origin main

# Update dependencies
cd backend && npm install
cd ../frontend && npm install

# Restart services
./stop.sh
./start.sh
```

### Database Backups
```bash
# Create backup
pg_dump -h localhost -U company_user company_ops > backup_$(date +%Y%m%d).sql

# Restore backup
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops < backup_20240802.sql
```

## 🆘 Support

If you encounter issues:

1. Check the troubleshooting section above
2. Review log files for error messages
3. Ensure all prerequisites are installed
4. Verify environment variables are correct
5. Check that all required ports are available

### Getting Help

- Create an issue in the GitHub repository
- Check existing issues for similar problems
- Provide log files and error messages when reporting issues

---

**🎉 Congratulations! Your Company Operations Management System should now be running successfully!**

Visit http://localhost:3002 and login with `admin / password123` to start managing your company operations.
