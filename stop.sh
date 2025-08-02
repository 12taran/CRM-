#!/bin/bash

# Company Operations System - Stop Script
# Stops both backend and frontend servers

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

echo "🛑 Stopping Company Operations System"
echo "====================================="
echo ""

# Function to kill processes on specific ports
kill_port() {
    local port=$1
    local service_name=$2
    local pids=$(lsof -ti:$port 2>/dev/null)
    if [ ! -z "$pids" ]; then
        print_info "Stopping $service_name (port $port): $pids"
        kill -TERM $pids 2>/dev/null || true
        sleep 3
        
        # Force kill if still running
        local remaining_pids=$(lsof -ti:$port 2>/dev/null)
        if [ ! -z "$remaining_pids" ]; then
            print_info "Force killing $service_name: $remaining_pids"
            kill -9 $remaining_pids 2>/dev/null || true
        fi
        print_status "$service_name stopped"
    else
        print_info "$service_name not running on port $port"
    fi
}

# Stop backend (port 3001)
kill_port 3001 "Backend"

# Stop frontend (port 3002)
kill_port 3002 "Frontend"

# Kill any remaining processes by name
print_info "Cleaning up remaining processes..."

# Kill backend processes
pkill -f "server-simple.js" 2>/dev/null && print_status "Backend processes killed" || true

# Kill frontend processes
pkill -f "react-scripts" 2>/dev/null && print_status "Frontend processes killed" || true
pkill -f "npm start" 2>/dev/null || true

# Kill any webpack processes
pkill -f "webpack" 2>/dev/null || true

sleep 2

echo ""
echo "🧹 Cleanup Complete"
echo ""

# Check if ports are now free
if ! lsof -Pi :3001 -sTCP:LISTEN -t >/dev/null 2>&1; then
    print_status "Port 3001 (Backend) is now free"
else
    echo "⚠️  Port 3001 still in use"
fi

if ! lsof -Pi :3002 -sTCP:LISTEN -t >/dev/null 2>&1; then
    print_status "Port 3002 (Frontend) is now free"
else
    echo "⚠️  Port 3002 still in use"
fi

echo ""
print_status "Company Operations System stopped successfully!"
echo ""
echo "To start again, run: ./start.sh"
