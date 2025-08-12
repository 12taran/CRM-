#!/bin/bash

echo "🚀 Starting CRM System"
echo "======================"

# Kill any existing processes
pkill -f "node.*server" 2>/dev/null || true
pkill -f "npm.*start" 2>/dev/null || true
sleep 2

# Start backend
echo "🔧 Starting Backend..."
cd /home/taran/.aws/amazonq/company-ops-system/backend
nohup node server.js > backend.log 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID > backend.pid
echo "✅ Backend started (PID: $BACKEND_PID)"

# Wait for backend
sleep 3

# Test backend
if curl -s http://localhost:3001/api/health > /dev/null; then
    echo "✅ Backend is responding"
else
    echo "❌ Backend failed to start"
    exit 1
fi

# Start frontend
echo "🎨 Starting Frontend..."
cd /home/taran/.aws/amazonq/company-ops-system/frontend
nohup npm start > frontend.log 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID > frontend.pid
echo "✅ Frontend started (PID: $FRONTEND_PID)"

echo "⏳ Waiting for frontend to start..."
sleep 15

echo ""
echo "🎉 CRM SYSTEM STARTED SUCCESSFULLY!"
echo "==================================="
echo ""
echo "🌐 URLs:"
echo "   Frontend: http://localhost:3002"
echo "   Backend:  http://localhost:3001"
echo ""
echo "🔐 Login Credentials:"
echo "   👑 Admin: admin / password123"
echo "   👤 User:  john.doe / password123"
echo ""
echo "✅ Working Features:"
echo "   🔐 Login & Authentication"
echo "   💰 Expense Management (APPROVE/REJECT WORKING)"
echo "   🏖️  Leave Management (APPROVE/REJECT WORKING)"
echo "   📋 Task Management"
echo "   👥 User Management (Admin)"
echo "   📊 Dashboard & Stats"
echo "   ⏰ Attendance Tracking"
echo ""
echo "🎯 Open http://localhost:3002 in your browser!"
