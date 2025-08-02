# 🏢 Company Operations Management System

A complete full-stack company operations management system with role-based access control, expense management, leave management, and user administration.

## ✨ Features

### 👑 Admin Features
- **Complete Dashboard**: Overview of all company operations
- **Expense Management**: Approve/reject employee expense requests
- **Leave Management**: Approve/reject employee leave applications
- **User Management**: Add, edit, deactivate users
- **Task Assignment**: Assign and track tasks for employees
- **Document Review**: View and verify user uploaded documents
- **Analytics**: Real-time company statistics and reports

### 👤 User Features
- **Personal Profile**: Upload avatar, manage personal information
- **Expense Requests**: Submit expense requests with receipt uploads
- **Leave Requests**: Apply for different types of leave
- **Task Management**: View and update assigned tasks
- **Document Upload**: Upload KYC documents for verification
- **Status Tracking**: Track approval status of requests

### 🔐 Security Features
- **Role-Based Access Control (RBAC)**: Users see only their data, admins see everything
- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: Secure password storage with bcrypt
- **File Upload Security**: Validated file uploads with size limits
- **Protected Routes**: API endpoints protected by role-based middleware

## 🛠️ Tech Stack

### Frontend
- **React 18**: Modern React with hooks
- **React Router**: Client-side routing
- **Tailwind CSS**: Utility-first CSS framework
- **React Hot Toast**: Beautiful notifications
- **Axios**: HTTP client for API calls

### Backend
- **Node.js**: JavaScript runtime
- **Express.js**: Web application framework
- **PostgreSQL**: Relational database
- **JWT**: JSON Web Tokens for authentication
- **Multer**: File upload handling
- **bcrypt**: Password hashing

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd company-ops-system
```

### 2. Automated Setup (Recommended)
```bash
# Make scripts executable
chmod +x setup.sh start.sh

# Run complete setup (installs dependencies, sets up database, starts servers)
./setup.sh

# Or just start the servers (if already set up)
./start.sh
```

### 3. Manual Setup

#### Database Setup
```bash
# Install PostgreSQL and create database
sudo -u postgres createdb company_ops
sudo -u postgres createuser company_user
sudo -u postgres psql -c "ALTER USER company_user WITH PASSWORD 'password123';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE company_ops TO company_user;"

# Run database schema
psql -h localhost -U company_user -d company_ops -f database/schema.sql
psql -h localhost -U company_user -d company_ops -f database/sample_data.sql
```

#### Backend Setup
```bash
cd backend
npm install
node server-simple.js
```

#### Frontend Setup
```bash
cd frontend
npm install
PORT=3002 npm start
```

## 🔧 Configuration

### Environment Variables
Create `.env` files in both frontend and backend directories:

#### Backend `.env`
```env
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=company_ops
DB_USER=company_user
DB_PASSWORD=password123
JWT_SECRET=your-secret-key-here
```

#### Frontend `.env`
```env
REACT_APP_API_URL=http://localhost:3001
PORT=3002
```

## 🔐 Default Login Credentials

### Admin Account
- **Username**: `admin`
- **Password**: `password123`
- **Access**: Full system administration

### Demo User Accounts
- **Username**: `john.doe` / **Password**: `password123`
- **Username**: `jane.smith` / **Password**: `password123`
- **Access**: Personal data only

### Create New Account
- Visit the registration page to create your own account
- Choose between Admin or User role
- Fill in personal and work information

## 📱 Usage

### For Administrators
1. Login with admin credentials
2. Access "Admin Dashboard" from navigation
3. Use tabs to navigate between:
   - **Overview**: Company statistics
   - **Expenses**: Approve/reject expense requests
   - **Leaves**: Manage leave applications
   - **Users**: User management and directory
   - **Tasks**: Task assignment and tracking

### For Users
1. Login with user credentials
2. Access personal features:
   - **Profile**: Manage personal information and avatar
   - **My Expenses**: Submit and track expense requests
   - **My Leaves**: Apply for and track leave requests
   - **My Tasks**: View and update assigned tasks

## 🗂️ Project Structure

```
company-ops-system/
├── frontend/                 # React frontend application
│   ├── public/              # Static files
│   ├── src/
│   │   ├── components/      # Reusable React components
│   │   ├── pages/          # Page components
│   │   ├── context/        # React context providers
│   │   └── services/       # API service functions
│   └── package.json
├── backend/                 # Node.js backend application
│   ├── config/             # Database configuration
│   ├── middleware/         # Express middleware
│   ├── routes/            # API route handlers
│   ├── uploads/           # File upload directory
│   └── server-simple.js   # Main server file
├── database/              # Database schema and sample data
│   ├── schema.sql         # Database structure
│   └── sample_data.sql    # Initial data
├── scripts/               # Utility scripts
├── setup.sh              # Automated setup script
├── start.sh              # Server startup script
└── README.md
```

## 🔄 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile
- `POST /api/auth/avatar` - Upload user avatar

### Expenses (RBAC Applied)
- `GET /api/expenses` - Get expenses (admin: all, user: own)
- `POST /api/expenses` - Create expense request
- `PUT /api/expenses/:id` - Update expense request
- `DELETE /api/expenses/:id` - Delete expense request
- `PUT /api/expenses/:id/approve` - Approve expense (admin only)
- `PUT /api/expenses/:id/reject` - Reject expense (admin only)

### Leaves (RBAC Applied)
- `GET /api/leaves` - Get leave requests (admin: all, user: own)
- `POST /api/leaves` - Create leave request
- `PUT /api/leaves/:id` - Update leave request
- `DELETE /api/leaves/:id` - Delete leave request
- `PUT /api/leaves/:id/approve` - Approve leave (admin only)
- `PUT /api/leaves/:id/reject` - Reject leave (admin only)

### Users (Admin Only)
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id/deactivate` - Deactivate user

### Tasks
- `GET /api/tasks` - Get tasks (admin: all, user: assigned)
- `POST /api/tasks` - Create task (admin only)
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

## 🧪 Testing

### Run Tests
```bash
# Test complete system
./test-full-system.sh

# Test user flow
./test-user-flow.sh

# Test integration
./test-integration.sh
```

### Manual Testing Checklist
- [ ] Admin can login and access dashboard
- [ ] Admin can see all user data
- [ ] Admin can approve/reject expenses
- [ ] Admin can approve/reject leaves
- [ ] User can login and see only own data
- [ ] User can submit expense requests
- [ ] User can submit leave requests
- [ ] User can upload avatar and update profile
- [ ] Registration system works
- [ ] File uploads work properly

## 🚀 Deployment

### Development
```bash
./start.sh
```

### Production
1. Set up production database
2. Configure environment variables
3. Build frontend: `cd frontend && npm run build`
4. Use process manager like PM2 for backend
5. Set up reverse proxy (nginx) for frontend

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

If you encounter any issues:

1. Check the logs in `backend.log` and `frontend.log`
2. Ensure PostgreSQL is running
3. Verify all dependencies are installed
4. Check that ports 3001 and 3002 are available

### Common Issues

**Database Connection Error**:
- Ensure PostgreSQL is running
- Check database credentials in configuration
- Verify database exists and user has permissions

**Frontend Not Loading**:
- Check if backend is running on port 3001
- Verify API URL in frontend configuration
- Clear browser cache and try again

**File Upload Issues**:
- Check file size limits (2MB for avatars, 5MB for receipts)
- Ensure uploads directory has write permissions
- Verify file types are allowed (JPG, PNG, PDF)

## 🎯 Roadmap

- [ ] Email notifications for approvals/rejections
- [ ] Advanced reporting and analytics
- [ ] Mobile app development
- [ ] Integration with external HR systems
- [ ] Advanced workflow management
- [ ] Multi-language support

---

**🎉 Your complete company operations management system is ready to use!**

For questions or support, please create an issue in the repository.
