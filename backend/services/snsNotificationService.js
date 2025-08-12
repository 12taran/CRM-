const AWS = require('aws-sdk');

// Configure AWS SNS
const sns = new AWS.SNS({
  region: process.env.AWS_REGION || 'us-east-1',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

class SNSNotificationService {
  constructor() {
    this.topicArn = process.env.SNS_TOPIC_ARN;
    this.fromEmail = process.env.FROM_EMAIL || 'noreply@company.com';
  }

  // Create SNS topic if it doesn't exist
  async createTopic(topicName = 'CRM-Notifications') {
    try {
      const params = {
        Name: topicName,
        DisplayName: 'CRM System Notifications'
      };
      
      const result = await sns.createTopic(params).promise();
      console.log('✅ SNS Topic created:', result.TopicArn);
      return result.TopicArn;
    } catch (error) {
      console.error('❌ Error creating SNS topic:', error);
      throw error;
    }
  }

  // Subscribe email to SNS topic
  async subscribeEmail(email, topicArn = this.topicArn) {
    try {
      const params = {
        Protocol: 'email',
        TopicArn: topicArn,
        Endpoint: email
      };
      
      const result = await sns.subscribe(params).promise();
      console.log(`✅ Email ${email} subscribed to SNS topic`);
      return result.SubscriptionArn;
    } catch (error) {
      console.error('❌ Error subscribing email to SNS:', error);
      throw error;
    }
  }

  // Send notification via SNS
  async sendNotification(message, subject, targetEmail = null) {
    try {
      // If no topic ARN is configured, fall back to console logging
      if (!this.topicArn) {
        console.log('📧 EMAIL NOTIFICATION (SNS not configured):');
        console.log(`To: ${targetEmail}`);
        console.log(`Subject: ${subject}`);
        console.log(`Message: ${message}`);
        return { success: true, method: 'console' };
      }

      const params = {
        Message: message,
        Subject: subject,
        TopicArn: this.topicArn
      };

      const result = await sns.publish(params).promise();
      console.log('✅ SNS notification sent:', result.MessageId);
      return { success: true, messageId: result.MessageId, method: 'sns' };
    } catch (error) {
      console.error('❌ Error sending SNS notification:', error);
      // Fall back to console logging
      console.log('📧 EMAIL NOTIFICATION (SNS failed, fallback):');
      console.log(`To: ${targetEmail}`);
      console.log(`Subject: ${subject}`);
      console.log(`Message: ${message}`);
      return { success: true, method: 'fallback' };
    }
  }

  // Task Assignment Notification
  async notifyTaskAssigned(taskData, assigneeData, assignerData) {
    const subject = `🎯 New Task Assigned: ${taskData.title}`;
    const message = `
Hello ${assigneeData.first_name},

You have been assigned a new task:

📋 Task Details:
• Title: ${taskData.title}
• Description: ${taskData.description}
• Priority: ${taskData.priority}
• Due Date: ${taskData.due_date ? new Date(taskData.due_date).toLocaleDateString() : 'Not specified'}
• Assigned by: ${assignerData.first_name} ${assignerData.last_name}

Please log in to your CRM dashboard to view the complete task details and update your progress.

🌐 Access your dashboard: http://localhost:3002/tasks

Best regards,
CRM System
    `;

    return await this.sendNotification(message, subject, assigneeData.email);
  }

  // Leave Request Status Notification
  async notifyLeaveStatus(leaveData, employeeData, approverData, status) {
    const statusEmoji = status === 'approved' ? '✅' : '❌';
    const statusText = status === 'approved' ? 'Approved' : 'Rejected';
    
    const subject = `${statusEmoji} Leave Request ${statusText}`;
    const message = `
Hello ${employeeData.first_name},

Your leave request has been ${statusText.toLowerCase()}.

🏖️ Leave Request Details:
• Leave Type: ${leaveData.leave_type}
• Start Date: ${new Date(leaveData.start_date).toLocaleDateString()}
• End Date: ${new Date(leaveData.end_date).toLocaleDateString()}
• Duration: ${leaveData.days_requested} days
• Reason: ${leaveData.reason}
• Status: ${statusText}
• ${status === 'approved' ? 'Approved' : 'Reviewed'} by: ${approverData.first_name} ${approverData.last_name}

${leaveData.admin_notes ? `📝 Admin Notes: ${leaveData.admin_notes}` : ''}

🌐 View details: http://localhost:3002/leaves

Best regards,
CRM System
    `;

    return await this.sendNotification(message, subject, employeeData.email);
  }

  // Expense Request Status Notification
  async notifyExpenseStatus(expenseData, employeeData, approverData, status) {
    const statusEmoji = status === 'approved' ? '✅' : '❌';
    const statusText = status === 'approved' ? 'Approved' : 'Rejected';
    
    const subject = `${statusEmoji} Expense Request ${statusText}: ₹${expenseData.amount}`;
    const message = `
Hello ${employeeData.first_name},

Your expense request has been ${statusText.toLowerCase()}.

💰 Expense Request Details:
• Title: ${expenseData.title}
• Description: ${expenseData.description}
• Amount: ₹${parseFloat(expenseData.amount).toLocaleString('en-IN')}
• Category: ${expenseData.category}
• Status: ${statusText}
• ${status === 'approved' ? 'Approved' : 'Reviewed'} by: ${approverData.first_name} ${approverData.last_name}
• Date: ${new Date(expenseData.submitted_at).toLocaleDateString()}

${expenseData.rejection_reason ? `📝 Admin Notes: ${expenseData.rejection_reason}` : ''}

${status === 'approved' ? 
  '🎉 Your expense has been approved and will be processed for reimbursement.' : 
  '📋 Please review the admin notes and resubmit if necessary.'}

🌐 View details: http://localhost:3002/expenses

Best regards,
CRM System
    `;

    return await this.sendNotification(message, subject, employeeData.email);
  }

  // Task Status Update Notification (for task creators/admins)
  async notifyTaskStatusUpdate(taskData, employeeData, newStatus) {
    const statusEmoji = {
      'completed': '✅',
      'in_progress': '🔄',
      'pending': '⏳',
      'cancelled': '❌'
    };

    const subject = `${statusEmoji[newStatus] || '📋'} Task Status Updated: ${taskData.title}`;
    const message = `
Hello,

A task status has been updated:

📋 Task Details:
• Title: ${taskData.title}
• Updated by: ${employeeData.first_name} ${employeeData.last_name}
• New Status: ${newStatus.replace('_', ' ').toUpperCase()}
• Priority: ${taskData.priority}
• Due Date: ${taskData.due_date ? new Date(taskData.due_date).toLocaleDateString() : 'Not specified'}

🌐 View task details: http://localhost:3002/tasks

Best regards,
CRM System
    `;

    return await this.sendNotification(message, subject);
  }

  // New User Welcome Notification
  async notifyNewUserWelcome(userData, tempPassword = null) {
    const subject = `🎉 Welcome to CRM System - Account Created`;
    const message = `
Hello ${userData.first_name},

Welcome to our CRM System! Your account has been successfully created.

👤 Account Details:
• Name: ${userData.first_name} ${userData.last_name}
• Username: ${userData.username}
• Email: ${userData.email}
• Role: ${userData.role}
${tempPassword ? `• Temporary Password: ${tempPassword}` : ''}

🌐 Access your dashboard: http://localhost:3002/login

${tempPassword ? '🔒 Please change your password after your first login for security.' : ''}

If you have any questions, please contact your system administrator.

Best regards,
CRM System
    `;

    return await this.sendNotification(message, subject, userData.email);
  }

  // Bulk Notification for Admins
  async notifyBulkOperation(adminData, operation, count, details) {
    const subject = `📊 Bulk Operation Completed: ${operation}`;
    const message = `
Hello ${adminData.first_name},

Your bulk operation has been completed successfully.

📋 Operation Details:
• Operation: ${operation}
• Records Affected: ${count}
• Performed by: ${adminData.first_name} ${adminData.last_name}
• Date: ${new Date().toLocaleString()}

${details ? `📝 Additional Details: ${details}` : ''}

🌐 View updated records: http://localhost:3002/financial

Best regards,
CRM System
    `;

    return await this.sendNotification(message, subject, adminData.email);
  }

  // System Alert Notification
  async notifySystemAlert(alertType, message, adminEmails = []) {
    const subject = `🚨 CRM System Alert: ${alertType}`;
    const alertMessage = `
System Alert Notification

🚨 Alert Type: ${alertType}
📅 Date: ${new Date().toLocaleString()}
📝 Details: ${message}

Please check the system logs and take appropriate action if necessary.

🌐 System Dashboard: http://localhost:3002/admin

Best regards,
CRM System
    `;

    return await this.sendNotification(alertMessage, subject);
  }
}

module.exports = new SNSNotificationService();
