// Notification Model - MongoDB Schema

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['reply', 'mention', 'upvote'],
    required: true
  },
  commentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    required: true
  },
  pageUrl: {
    type: String,
    required: true
  },
  pageTitle: {
    type: String,
    default: ''
  },
  message: {
    type: String,
    required: true
  },
  isRead: {
    type: Boolean,
    default: false,
    index: true
  },
  readAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Index for efficient unread notifications query
notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

// Static to get unread notifications for a user
notificationSchema.statics.getUnread = function(userId, limit = 20) {
  return this.find({
    recipientId: userId,
    isRead: false
  })
  .populate('senderId', 'username picture')
  .sort({ createdAt: -1 })
  .limit(limit);
};

// Method to mark as read
notificationSchema.methods.markAsRead = function() {
  this.isRead = true;
  this.readAt = new Date();
  return this.save();
};

// Static to mark all as read for a user
notificationSchema.statics.markAllRead = function(userId) {
  return this.updateMany(
    { recipientId: userId, isRead: false },
    { isRead: true, readAt: new Date() }
  );
};

module.exports = mongoose.model('Notification', notificationSchema);
