#!/bin/bash

# Company Operations System - Start Script
# Starts both backend and frontend servers

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

echo "🚀 Starting Company Operations System"
echo "====================================="
echo ""

# Function to check if port is in use
check_port() {
    if lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0  # Port is in use
    else
        return 1  # Port is free
    fi
}

# Function to kill processes on specific ports
kill_port() {
    local port=$1
    local pids=$(lsof -ti:$port 2>/dev/null)
    if [ ! -z "$pids" ]; then
        echo "Killing processes on port $port: $pids"
        kill -9 $pids 2>/dev/null || true
        sleep 2
    fi
}

# Check if setup has been run
if [ ! -f "backend/.env" ] || [ ! -f "frontend/.env" ]; then
    print_warning "Configuration files not found. Running setup first..."
    if [ -f "setup.sh" ]; then
        chmod +x setup.sh
        ./setup.sh
    else
        print_error "Setup script not found. Please run setup manually."
        exit 1
    fi
fi

# Check if node_modules exist
if [ ! -d "backend/node_modules" ] || [ ! -d "frontend/node_modules" ]; then
    print_warning "Dependencies not installed. Installing now..."
    
    if [ ! -d "backend/node_modules" ]; then
        print_info "Installing backend dependencies..."
        cd backend && npm install && cd ..
    fi
    
    if [ ! -d "frontend/node_modules" ]; then
        print_info "Installing frontend dependencies..."
        cd frontend && npm install && cd ..
    fi
fi

# Stop any existing processes
print_info "Stopping any existing processes..."
kill_port 3001  # Backend
kill_port 3002  # Frontend

# Kill any remaining processes
pkill -f "server-simple.js" 2>/dev/null || true
pkill -f "react-scripts" 2>/dev/null || true
pkill -f "npm start" 2>/dev/null || true

sleep 3

echo ""
echo "🔧 Starting Backend Server..."
echo ""

# Check if backend directory exists
if [ ! -d "backend" ]; then
    print_error "Backend directory not found"
    exit 1
fi

# Start backend
cd backend
if [ ! -f "server-simple.js" ]; then
    print_error "Backend server file not found: server-simple.js"
    exit 1
fi

# Start backend in background
nohup node server-simple.js > ../backend.log 2>&1 &
BACKEND_PID=$!
cd ..

print_info "Backend PID: $BACKEND_PID"
print_info "Waiting for backend to start..."

# Wait for backend to start
for i in {1..10}; do
    sleep 2
    if curl -s http://localhost:3001/health >/dev/null 2>&1; then
        print_status "Backend started successfully on http://localhost:3001"
        break
    fi
    if [ $i -eq 10 ]; then
        print_error "Backend failed to start. Check backend.log for errors."
        tail -10 backend.log
        exit 1
    fi
    echo -n "."
done

echo ""
echo "🌐 Starting Frontend Server..."
echo ""

# Check if frontend directory exists
if [ ! -d "frontend" ]; then
    print_error "Frontend directory not found"
    exit 1
fi

# Start frontend
cd frontend
PORT=3002 BROWSER=none npm start > ../frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..

print_info "Frontend PID: $FRONTEND_PID"
print_info "Waiting for frontend to start (this may take 30-60 seconds)..."

# Wait for frontend to start
for i in {1..30}; do
    sleep 3
    if curl -s -o /dev/null -w "%{http_code}" http://localhost:3002 | grep -q "200"; then
        print_status "Frontend started successfully on http://localhost:3002"
        break
    fi
    if [ $i -eq 30 ]; then
        print_warning "Frontend is taking longer than expected. It may still be starting..."
        print_info "Check frontend.log for details"
        break
    fi
    echo -n "."
done

echo ""
echo "🧪 System Health Check..."
echo ""

# Test backend
BACKEND_STATUS=$(curl -s http://localhost:3001/health 2>/dev/null | grep -o '"status":"OK"' || echo "")
if [ ! -z "$BACKEND_STATUS" ]; then
    print_status "Backend health check: OK"
else
    print_error "Backend health check failed"
fi

# Test frontend
FRONTEND_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3002 2>/dev/null)
if [ "$FRONTEND_STATUS" = "200" ]; then
    print_status "Frontend health check: OK"
else
    print_warning "Frontend health check: $FRONTEND_STATUS (may still be starting)"
fi

# Test database connection
if cd backend && node -e "
const pool = require('./config/database');
pool.query('SELECT 1', (err, result) => {
    if (err) {
        console.log('Database connection failed');
        process.exit(1);
    } else {
        console.log('Database connection successful');
        process.exit(0);
    }
});
" 2>/dev/null; then
    print_status "Database connection: OK"
    cd ..
else
    print_error "Database connection failed"
    cd ..
fi

echo ""
echo "🎉 System Started Successfully!"
echo ""
echo "📋 System Information:"
echo "======================"
echo "🔧 Backend:  http://localhost:3001 (PID: $BACKEND_PID)"
echo "🌐 Frontend: http://localhost:3002 (PID: $FRONTEND_PID)"
echo "📊 Logs:     backend.log, frontend.log"
echo ""
echo "🔐 Login Credentials:"
echo "===================="
echo "👑 Admin:  admin / password123"
echo "👤 User:   john.doe / password123"
echo "👤 User:   jane.smith / password123"
echo ""
echo "🎯 What to do next:"
echo "=================="
echo "1. Open http://localhost:3002 in your browser"
echo "2. Login with any of the credentials above"
echo "3. Explore the features:"
echo "   • Admin: Full system management"
echo "   • User: Personal data management"
echo "4. Create your own account using the registration page"
echo ""
echo "🛑 To stop the system:"
echo "====================="
echo "kill $BACKEND_PID $FRONTEND_PID"
echo "or"
echo "pkill -f 'server-simple.js' && pkill -f 'react-scripts'"
echo ""
echo "📝 Logs:"
echo "========"
echo "Backend logs: tail -f backend.log"
echo "Frontend logs: tail -f frontend.log"
echo ""
print_status "System is ready! Visit http://localhost:3002 to get started."

# Keep script running to show process info
echo ""
echo "Press Ctrl+C to stop monitoring (servers will continue running)"
echo "Monitoring system status..."

# Monitor system (optional)
while true; do
    sleep 30
    
    # Check if processes are still running
    if ! kill -0 $BACKEND_PID 2>/dev/null; then
        print_error "Backend process died! Check backend.log"
        break
    fi
    
    if ! kill -0 $FRONTEND_PID 2>/dev/null; then
        print_error "Frontend process died! Check frontend.log"
        break
    fi
    
    echo "$(date): System running normally (Backend: $BACKEND_PID, Frontend: $FRONTEND_PID)"
done
