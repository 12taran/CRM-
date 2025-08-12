#!/bin/bash

echo "🛑 Stopping CRM System"
echo "======================"

# Stop backend
if [ -f "/home/taran/.aws/amazonq/company-ops-system/backend/backend.pid" ]; then
    BACKEND_PID=$(cat /home/taran/.aws/amazonq/company-ops-system/backend/backend.pid)
    if kill -0 $BACKEND_PID 2>/dev/null; then
        kill $BACKEND_PID
        echo "✅ Backend stopped"
    fi
    rm -f /home/taran/.aws/amazonq/company-ops-system/backend/backend.pid
fi

# Stop frontend
if [ -f "/home/taran/.aws/amazonq/company-ops-system/frontend/frontend.pid" ]; then
    FRONTEND_PID=$(cat /home/taran/.aws/amazonq/company-ops-system/frontend/frontend.pid)
    if kill -0 $FRONTEND_PID 2>/dev/null; then
        kill $FRONTEND_PID
        echo "✅ Frontend stopped"
    fi
    rm -f /home/taran/.aws/amazonq/company-ops-system/frontend/frontend.pid
fi

# Clean up any remaining processes
pkill -f "node.*server" 2>/dev/null || true
pkill -f "npm.*start" 2>/dev/null || true

# Free up ports
fuser -k 3001/tcp 2>/dev/null || true
fuser -k 3002/tcp 2>/dev/null || true

echo "✅ System stopped successfully"
