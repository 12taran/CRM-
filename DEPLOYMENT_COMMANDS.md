# 🚀 CRM System Deployment Commands

## 🎯 **QUICK START (One Command)**

```bash
# Clone and start everything automatically
git clone https://github.com/Planning-Earth-pvt-ltd/CRM-.git
cd CRM-
./setup.sh && ./start.sh
```

## 📋 **STEP-BY-STEP DEPLOYMENT**

### **1. Clone the Repository**
```bash
git clone https://github.com/Planning-Earth-pvt-ltd/CRM-.git
cd CRM-
```

### **2. Database Setup**
```bash
# Create database and user
sudo -u postgres createdb company_ops
sudo -u postgres createuser company_user
sudo -u postgres psql -c "ALTER USER company_user WITH PASSWORD 'password123';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE company_ops TO company_user;"

# Run database schema and sample data
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops -f database/schema.sql
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops -f database/sample_data.sql
```

### **3. Backend Deployment**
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

# Start backend
node server-simple.js
```

### **4. Frontend Deployment**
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

## 🔧 **AUTOMATED SCRIPTS**

### **Complete Setup (First Time)**
```bash
./setup.sh
```

### **Start System (After Setup)**
```bash
./start.sh
```

### **Stop System**
```bash
./stop.sh
```

## 🐳 **DOCKER DEPLOYMENT**

### **Using Docker Compose**
```bash
docker-compose up -d
```

### **Manual Docker**
```bash
# Build and run backend
cd backend
docker build -t crm-backend .
docker run -d -p 3001:3001 --name crm-backend crm-backend

# Build and run frontend
cd ../frontend
docker build -t crm-frontend .
docker run -d -p 3002:3002 --name crm-frontend crm-frontend
```

## ☁️ **PRODUCTION DEPLOYMENT**

### **Backend (PM2)**
```bash
# Install PM2 globally
npm install -g pm2

# Start backend with PM2
cd backend
pm2 start server-simple.js --name "crm-backend"
pm2 save
pm2 startup
```

### **Frontend (Build & Serve)**
```bash
# Build for production
cd frontend
npm run build

# Serve with nginx or serve
npm install -g serve
serve -s build -l 3002
```

## 🧪 **TESTING COMMANDS**

### **Test Backend**
```bash
# Health check
curl http://localhost:3001/health

# Test login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "password123"}'
```

### **Test Frontend**
```bash
# Check if frontend is running
curl -I http://localhost:3002
```

## 🔍 **TROUBLESHOOTING COMMANDS**

### **Check Running Processes**
```bash
# Check backend
ps aux | grep "server-simple.js"
lsof -i :3001

# Check frontend
ps aux | grep "react-scripts"
lsof -i :3002
```

### **Kill Processes**
```bash
# Kill backend
pkill -f "server-simple.js"

# Kill frontend
pkill -f "react-scripts"

# Kill by port
lsof -ti:3001 | xargs kill -9
lsof -ti:3002 | xargs kill -9
```

### **Check Logs**
```bash
# Backend logs
tail -f backend.log

# Frontend logs
tail -f frontend.log

# Database logs
sudo tail -f /var/log/postgresql/postgresql-*.log
```

## 📊 **MONITORING COMMANDS**

### **System Status**
```bash
# Check all services
systemctl status postgresql
curl -s http://localhost:3001/health | jq .
curl -I http://localhost:3002
```

### **Database Status**
```bash
# Connect to database
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops

# Check data
PGPASSWORD=password123 psql -h localhost -U company_user -d company_ops -c "SELECT COUNT(*) FROM users;"
```

## 🌐 **ACCESS POINTS**

After deployment, access your system at:

- **Frontend**: http://localhost:3002
- **Backend API**: http://localhost:3001
- **Health Check**: http://localhost:3001/health

## 🔐 **DEFAULT CREDENTIALS**

- **Admin**: admin / password123
- **User**: john.doe / password123
- **User**: jane.smith / password123

## 📝 **ENVIRONMENT VARIABLES**

### **Backend (.env)**
```env
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=company_ops
DB_USER=company_user
DB_PASSWORD=password123
JWT_SECRET=your-super-secret-jwt-key
NODE_ENV=development
```

### **Frontend (.env)**
```env
REACT_APP_API_URL=http://localhost:3001
PORT=3002
BROWSER=none
```

## 🚀 **RECOMMENDED DEPLOYMENT FLOW**

### **For Development**
```bash
git clone https://github.com/Planning-Earth-pvt-ltd/CRM-.git
cd CRM-
./setup.sh    # One-time setup
./start.sh    # Start system
```

### **For Production**
```bash
git clone https://github.com/Planning-Earth-pvt-ltd/CRM-.git
cd CRM-
./setup.sh
cd backend && pm2 start server-simple.js --name crm-backend
cd ../frontend && npm run build && serve -s build -l 3002
```

## 🎯 **QUICK REFERENCE**

| Command | Purpose |
|---------|---------|
| `./setup.sh` | Complete system setup |
| `./start.sh` | Start both frontend & backend |
| `./stop.sh` | Stop all services |
| `node server-simple.js` | Start backend only |
| `PORT=3002 npm start` | Start frontend only |
| `docker-compose up -d` | Start with Docker |

---

**🎉 Your CRM system is ready to deploy with any of these methods!**
