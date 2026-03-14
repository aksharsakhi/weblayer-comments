// Users Routes - WebLayer Comments

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Comment = require('../models/Comment');
const { protect } = require('../middleware/auth');

// Get user stats
router.get('/stats', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    
    // Get total comments
    const totalComments = await Comment.countDocuments({
      userId,
      isDeleted: false
    });
    
    // Get total upvotes received
    const comments = await Comment.find({ userId, isDeleted: false });
    const totalUpvotes = comments.reduce((sum, comment) => sum + (comment.upvotes || 0), 0);
    
    // Get comments this week
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const commentsThisWeek = await Comment.countDocuments({
      userId,
      isDeleted: false,
      createdAt: { $gte: weekAgo }
    });
    
    res.json({
      totalComments,
      totalUpvotes,
      commentsThisWeek
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: 'Failed to fetch stats' });
  }
});

// Get user profile by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await User.findById(id).select('username picture createdAt');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Get user's comment count
    const commentCount = await Comment.countDocuments({
      userId: id,
      isDeleted: false
    });
    
    res.json({
      ...user.toPublicJSON(),
      commentCount
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Failed to fetch user' });
  }
});

// Get user's comments
router.get('/:id/comments', async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    const comments = await Comment.find({
      userId: id,
      isDeleted: false
    })
    .populate('userId', 'username picture')
    .sort({ createdAt: -1 })
    .limit(parseInt(limit))
    .skip((parseInt(page) - 1) * parseInt(limit));
    
    res.json(comments);
  } catch (error) {
    console.error('Get user comments error:', error);
    res.status(500).json({ message: 'Failed to fetch user comments' });
  }
});

// Update user profile
router.put('/profile', protect, async (req, res) => {
  try {
    const { username, picture } = req.body;
    
    const updateData = {};
    if (username) {
      // Check if username is taken
      const existing = await User.findOne({ 
        username, 
        _id: { $ne: req.user._id } 
      });
      if (existing) {
        return res.status(400).json({ message: 'Username already taken' });
      }
      updateData.username = username;
    }
    if (picture) updateData.picture = picture;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');
    
    res.json(user.toPublicJSON());
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

module.exports = router;
