-- Company Operations Management System Sample Data
-- Insert sample data for testing and demonstration

-- Insert departments
INSERT INTO departments (name, description, budget) VALUES
('Information Technology', 'Software development and IT infrastructure', 500000.00),
('Human Resources', 'Employee management and recruitment', 200000.00),
('Finance', 'Financial planning and accounting', 300000.00),
('Marketing', 'Brand promotion and customer acquisition', 250000.00),
('Operations', 'Daily business operations and logistics', 400000.00),
('Sales', 'Revenue generation and client relations', 350000.00);

-- Insert users (passwords are hashed version of 'password123')
INSERT INTO users (username, email, password_hash, first_name, last_name, phone, address, date_of_birth, joining_date, role, department_id, salary, is_active) VALUES
('admin', 'admin@company.com', '$2b$10$rOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZ', 'Admin', 'User', '+91-9999999999', '123 Admin Street, City', '1985-01-01', '2020-01-01', 'admin', 1, 100000.00, true),
('john.doe', 'john.doe@company.com', '$2b$10$rOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZ', 'John', 'Doe', '+91-9876543210', '456 Employee Lane, City', '1990-05-15', '2021-03-15', 'user', 1, 75000.00, true),
('jane.smith', 'jane.smith@company.com', '$2b$10$rOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZ', 'Jane', 'Smith', '+91-9876543211', '789 Worker Road, City', '1988-08-22', '2021-06-01', 'user', 2, 65000.00, true),
('mike.johnson', 'mike.johnson@company.com', '$2b$10$rOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZ', 'Mike', 'Johnson', '+91-9876543212', '321 Staff Avenue, City', '1992-12-10', '2022-01-10', 'user', 3, 70000.00, true),
('sarah.wilson', 'sarah.wilson@company.com', '$2b$10$rOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZ', 'Sarah', 'Wilson', '+91-9876543213', '654 Team Street, City', '1987-03-18', '2021-09-20', 'manager', 4, 85000.00, true),
('david.brown', 'david.brown@company.com', '$2b$10$rOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZQQZQQZQOzJqQZQQQZQQZ', 'David', 'Brown', '+91-9876543214', '987 Office Plaza, City', '1989-07-25', '2022-02-14', 'user', 5, 68000.00, true);

-- Update department managers
UPDATE departments SET manager_id = 1 WHERE name = 'Information Technology';
UPDATE departments SET manager_id = 3 WHERE name = 'Human Resources';
UPDATE departments SET manager_id = 4 WHERE name = 'Finance';
UPDATE departments SET manager_id = 5 WHERE name = 'Marketing';
UPDATE departments SET manager_id = 1 WHERE name = 'Operations';
UPDATE departments SET manager_id = 6 WHERE name = 'Sales';

-- Insert expense requests
INSERT INTO expense_requests (user_id, title, description, amount, category, request_type, status, submitted_at) VALUES
(2, 'Office Lunch Meeting', 'Client meeting lunch at downtown restaurant', 2500.00, 'Meals', 'expense', 'pending', '2024-08-01 10:30:00'),
(2, 'Software License', 'Annual subscription for development tools', 15000.00, 'Software', 'purchase', 'approved', '2024-07-28 14:20:00'),
(3, 'Travel Reimbursement', 'Flight tickets for conference attendance', 8500.00, 'Travel', 'reimbursement', 'pending', '2024-08-01 16:45:00'),
(4, 'Office Supplies', 'Stationery and printing materials', 1200.00, 'Office Supplies', 'purchase', 'approved', '2024-07-30 11:15:00'),
(5, 'Marketing Campaign', 'Social media advertising budget', 25000.00, 'Marketing', 'expense', 'pending', '2024-08-02 09:00:00'),
(6, 'Client Entertainment', 'Dinner with potential client', 3500.00, 'Meals', 'expense', 'rejected', '2024-07-29 18:30:00'),
(2, 'Training Course', 'Online certification program', 12000.00, 'Training', 'expense', 'pending', '2024-08-01 13:20:00'),
(3, 'Internet Bill', 'Monthly internet expense for home office', 1500.00, 'Utilities', 'reimbursement', 'approved', '2024-07-31 10:00:00');

-- Insert leave requests
INSERT INTO leave_requests (user_id, leave_type, start_date, end_date, total_days, reason, status, applied_at) VALUES
(2, 'annual', '2024-08-15', '2024-08-19', 5, 'Family vacation to Goa', 'pending', '2024-08-01 09:15:00'),
(3, 'sick', '2024-08-05', '2024-08-06', 2, 'Fever and cold symptoms', 'approved', '2024-08-04 20:30:00'),
(4, 'casual', '2024-08-12', '2024-08-12', 1, 'Personal work - bank visit', 'pending', '2024-08-01 14:45:00'),
(5, 'annual', '2024-09-01', '2024-09-10', 10, 'Wedding in family', 'pending', '2024-08-02 11:20:00'),
(6, 'emergency', '2024-08-03', '2024-08-04', 2, 'Medical emergency in family', 'approved', '2024-08-02 22:15:00'),
(2, 'casual', '2024-08-20', '2024-08-20', 1, 'House shifting work', 'rejected', '2024-07-30 16:30:00');

-- Insert tasks
INSERT INTO tasks (title, description, assigned_to, assigned_by, priority, status, due_date, created_at) VALUES
('Website Redesign', 'Update company website with new branding', 2, 1, 'high', 'in_progress', '2024-08-15', '2024-07-25 10:00:00'),
('Employee Handbook Update', 'Revise and update employee policies', 3, 1, 'medium', 'pending', '2024-08-20', '2024-08-01 14:30:00'),
('Quarterly Financial Report', 'Prepare Q2 financial analysis', 4, 1, 'urgent', 'pending', '2024-08-10', '2024-08-01 09:00:00'),
('Social Media Campaign', 'Launch new product marketing campaign', 5, 1, 'high', 'in_progress', '2024-08-12', '2024-07-28 11:15:00'),
('Sales Target Analysis', 'Analyze Q2 sales performance', 6, 1, 'medium', 'completed', '2024-08-05', '2024-07-20 16:45:00'),
('Database Optimization', 'Improve database query performance', 2, 1, 'low', 'pending', '2024-08-25', '2024-08-02 13:20:00'),
('Client Onboarding Process', 'Streamline new client registration', 3, 1, 'medium', 'in_progress', '2024-08-18', '2024-07-30 10:30:00');

-- Insert projects
INSERT INTO projects (name, description, manager_id, department_id, status, start_date, end_date, budget, created_at) VALUES
('E-commerce Platform', 'Development of new online shopping platform', 1, 1, 'active', '2024-06-01', '2024-12-31', 2000000.00, '2024-06-01 10:00:00'),
('HR Management System', 'Internal HR system for employee management', 3, 2, 'planning', '2024-08-15', '2024-11-30', 800000.00, '2024-07-15 14:30:00'),
('Financial Dashboard', 'Real-time financial reporting dashboard', 4, 3, 'active', '2024-07-01', '2024-10-31', 600000.00, '2024-07-01 09:15:00'),
('Brand Awareness Campaign', 'Multi-channel marketing campaign', 5, 4, 'active', '2024-08-01', '2024-09-30', 1500000.00, '2024-07-20 11:45:00');

-- Insert project members
INSERT INTO project_members (project_id, user_id, role, joined_at) VALUES
(1, 2, 'developer', '2024-06-01 10:30:00'),
(1, 6, 'sales_consultant', '2024-06-15 14:20:00'),
(2, 3, 'hr_specialist', '2024-07-15 15:00:00'),
(2, 2, 'technical_lead', '2024-07-20 10:15:00'),
(3, 4, 'financial_analyst', '2024-07-01 09:30:00'),
(3, 2, 'developer', '2024-07-05 11:00:00'),
(4, 5, 'marketing_manager', '2024-08-01 12:00:00'),
(4, 6, 'sales_representative', '2024-08-01 12:30:00');

-- Insert attendance records (last 7 days)
INSERT INTO attendance (user_id, date, check_in_time, check_out_time, total_hours, status, created_at) VALUES
-- John Doe attendance
(2, '2024-08-01', '09:15:00', '18:30:00', 8.25, 'present', '2024-08-01 09:15:00'),
(2, '2024-07-31', '09:00:00', '18:00:00', 8.00, 'present', '2024-07-31 09:00:00'),
(2, '2024-07-30', '09:30:00', '18:15:00', 7.75, 'late', '2024-07-30 09:30:00'),
(2, '2024-07-29', '09:10:00', '18:20:00', 8.17, 'present', '2024-07-29 09:10:00'),

-- Jane Smith attendance
(3, '2024-08-01', '08:45:00', '17:45:00', 8.00, 'present', '2024-08-01 08:45:00'),
(3, '2024-07-31', '09:00:00', '18:00:00', 8.00, 'present', '2024-07-31 09:00:00'),
(3, '2024-07-30', '09:00:00', '13:00:00', 4.00, 'half_day', '2024-07-30 09:00:00'),
(3, '2024-07-29', '09:05:00', '18:10:00', 8.08, 'present', '2024-07-29 09:05:00'),

-- Mike Johnson attendance
(4, '2024-08-01', '09:20:00', '18:25:00', 8.08, 'present', '2024-08-01 09:20:00'),
(4, '2024-07-31', '09:15:00', '18:30:00', 8.25, 'present', '2024-07-31 09:15:00'),
(4, '2024-07-30', '09:00:00', '18:00:00', 8.00, 'present', '2024-07-30 09:00:00'),
(4, '2024-07-29', NULL, NULL, 0.00, 'absent', '2024-07-29 23:59:59');

-- Insert notifications
INSERT INTO notifications (user_id, title, message, type, is_read, related_id, related_type, created_at) VALUES
(2, 'Expense Approved', 'Your software license expense request has been approved', 'success', false, 2, 'expense', '2024-08-01 15:30:00'),
(3, 'Leave Approved', 'Your sick leave request has been approved', 'success', true, 2, 'leave', '2024-08-01 10:15:00'),
(4, 'Task Assigned', 'New task assigned: Quarterly Financial Report', 'info', false, 3, 'task', '2024-08-01 09:05:00'),
(5, 'Project Update', 'Brand Awareness Campaign project has started', 'info', false, 4, 'project', '2024-08-01 12:30:00'),
(6, 'Expense Rejected', 'Your client entertainment expense was rejected. Reason: Exceeds policy limit', 'error', false, 6, 'expense', '2024-07-30 10:20:00'),
(2, 'Welcome', 'Welcome to the Company Operations System!', 'info', true, NULL, NULL, '2024-07-25 09:00:00');

-- Insert holidays
INSERT INTO holidays (name, date, type, description, created_at) VALUES
('Independence Day', '2024-08-15', 'public', 'National holiday celebrating independence', '2024-01-01 10:00:00'),
('Gandhi Jayanti', '2024-10-02', 'public', 'Birth anniversary of Mahatma Gandhi', '2024-01-01 10:00:00'),
('Diwali', '2024-11-01', 'public', 'Festival of lights', '2024-01-01 10:00:00'),
('Christmas', '2024-12-25', 'public', 'Christmas celebration', '2024-01-01 10:00:00'),
('New Year', '2025-01-01', 'public', 'New Year celebration', '2024-01-01 10:00:00'),
('Company Foundation Day', '2024-09-15', 'company', 'Company anniversary celebration', '2024-01-01 10:00:00');

-- Insert user documents (sample entries)
INSERT INTO user_documents (user_id, document_type, document_name, file_path, file_size, mime_type, is_verified, uploaded_at) VALUES
(2, 'aadhar', 'John_Doe_Aadhar.pdf', '/uploads/kyc/john_doe_aadhar.pdf', 245760, 'application/pdf', true, '2024-07-25 14:30:00'),
(2, 'pan', 'John_Doe_PAN.pdf', '/uploads/kyc/john_doe_pan.pdf', 189440, 'application/pdf', true, '2024-07-25 14:35:00'),
(3, 'aadhar', 'Jane_Smith_Aadhar.pdf', '/uploads/kyc/jane_smith_aadhar.pdf', 267520, 'application/pdf', false, '2024-07-28 11:20:00'),
(3, 'passport', 'Jane_Smith_Passport.pdf', '/uploads/kyc/jane_smith_passport.pdf', 334080, 'application/pdf', false, '2024-07-28 11:25:00'),
(4, 'aadhar', 'Mike_Johnson_Aadhar.pdf', '/uploads/kyc/mike_johnson_aadhar.pdf', 223360, 'application/pdf', true, '2024-08-01 16:45:00');

-- Update some expense requests with approval details
UPDATE expense_requests SET approved_by = 1, approved_at = '2024-07-29 10:30:00' WHERE id = 2;
UPDATE expense_requests SET approved_by = 1, approved_at = '2024-07-31 14:15:00' WHERE id = 4;
UPDATE expense_requests SET approved_by = 1, approved_at = '2024-08-01 09:45:00' WHERE id = 8;
UPDATE expense_requests SET approved_by = 1, approved_at = '2024-07-30 11:20:00', rejection_reason = 'Exceeds monthly entertainment budget limit' WHERE id = 6;

-- Update some leave requests with approval details
UPDATE leave_requests SET approved_by = 1, approved_at = '2024-08-01 08:30:00' WHERE id = 2;
UPDATE leave_requests SET approved_by = 1, approved_at = '2024-08-03 07:45:00' WHERE id = 5;
UPDATE leave_requests SET approved_by = 1, approved_at = '2024-07-31 10:15:00', rejection_reason = 'Insufficient casual leave balance' WHERE id = 6;

-- Update task completion
UPDATE tasks SET status = 'completed', completed_at = '2024-08-02 16:30:00' WHERE id = 5;

-- Verify user documents
UPDATE user_documents SET is_verified = true, verified_by = 1, verified_at = '2024-07-26 10:00:00' WHERE user_id = 2;
UPDATE user_documents SET is_verified = true, verified_by = 1, verified_at = '2024-08-02 11:30:00' WHERE user_id = 4;
