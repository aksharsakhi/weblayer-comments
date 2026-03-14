// Comments Routes - WebLayer Comments

const express = require('express');
const router = express.Router();
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { protect, optionalAuth } = require('../middleware/auth');

// Get comments for a page
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { pageUrl, page = 1, limit = 50, sort = 'newest' } = req.query;
    
    if (!pageUrl) {
      return res.status(400).json({ message: 'Page URL is required' });
    }
    
    const normalizedUrl = normalizeUrl(pageUrl);
    
    // Build sort query
    let sortQuery = { createdAt: -1 };
    if (sort === 'top') sortQuery = { upvotes: -1 };
    else if (sort === 'oldest') sortQuery = { createdAt: 1 };
    
    const comments = await Comment.find({
      pageUrl: normalizedUrl,
      isDeleted: false
    })
    .populate('userId', 'username picture createdAt')
    .sort(sortQuery)
    .limit(parseInt(limit))
    .skip((parseInt(page) - 1) * parseInt(limit));
    
    // Add userVote to each comment if user is logged in
    const commentsWithVote = comments.map(comment => {
      const commentObj = comment.toObject();
      if (req.user) {
        commentObj.userVote = comment.getUserVote(req.user._id);
      }
      return commentObj;
    });
    
    res.json(commentsWithVote);
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ message: 'Failed to fetch comments' });
  }
});

// Create a new comment
router.post('/', protect, async (req, res) => {
  try {
    const { pageUrl, pageTitle, text, parentCommentId, highlightText, highlightPosition } = req.body;
    
    if (!pageUrl || !text) {
      return res.status(400).json({ message: 'Page URL and comment text are required' });
    }
    
    // Check if parent comment exists (for replies)
    if (parentCommentId) {
      const parentExists = await Comment.findById(parentCommentId);
      if (!parentExists) {
        return res.status(404).json({ message: 'Parent comment not found' });
      }
    }
    
    const comment = await Comment.create({
      pageUrl: normalizeUrl(pageUrl),
      pageTitle: pageTitle || '',
      userId: req.user._id,
      text,
      parentCommentId: parentCommentId || null,
      highlightText: highlightText || null,
      highlightPosition: highlightPosition || null
    });
    
    // Populate user info
    await comment.populate('userId', 'username picture createdAt');
    
    // Create notification for reply
    if (parentCommentId) {
      const parentComment = await Comment.findById(parentCommentId).populate('userId');
      if (parentComment && parentComment.userId._id.toString() !== req.user._id.toString()) {
        await Notification.create({
          recipientId: parentComment.userId._id,
          senderId: req.user._id,
          type: 'reply',
          commentId: comment._id,
          pageUrl: comment.pageUrl,
          pageTitle: comment.pageTitle,
          message: `${req.user.username} replied to your comment: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`
        });
      }
    }
    
    res.status(201).json(comment);
  } catch (error) {
    console.error('Create comment error:', error);
    res.status(500).json({ message: 'Failed to create comment' });
  }
});

// Vote on a comment
router.post('/:id/vote', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { voteType } = req.body;
    
    if (!['upvote', 'downvote'].includes(voteType)) {
      return res.status(400).json({ message: 'Invalid vote type' });
    }
    
    const comment = await Comment.findById(id);
    
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }
    
    await comment.addVote(req.user._id, voteType);
    await comment.populate('userId', 'username picture createdAt');
    
    const commentObj = comment.toObject();
    commentObj.userVote = comment.getUserVote(req.user._id);
    
    // Create notification for upvote (not for downvote)
    if (voteType === 'upvote' && comment.userId._id.toString() !== req.user._id.toString()) {
      const existingNotification = await Notification.findOne({
        recipientId: comment.userId._id,
        senderId: req.user._id,
        type: 'upvote',
        commentId: comment._id
      });
      
      if (!existingNotification) {
        await Notification.create({
          recipientId: comment.userId._id,
          senderId: req.user._id,
          type: 'upvote',
          commentId: comment._id,
          pageUrl: comment.pageUrl,
          pageTitle: comment.pageTitle,
          message: `${req.user.username} upvoted your comment`
        });
      }
    }
    
    res.json(commentObj);
  } catch (error) {
    console.error('Vote error:', error);
    res.status(500).json({ message: 'Failed to vote on comment' });
  }
});

// Delete a comment (soft delete)
router.delete('/:id', protect, async (req, res) => {
  try {
    const { id } = req.params;
    
    const comment = await Comment.findById(id);
    
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }
    
    // Check ownership
    if (comment.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this comment' });
    }
    
    await comment.softDelete();
    
    res.json({ success: true, message: 'Comment deleted' });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ message: 'Failed to delete comment' });
  }
});

// Get a single comment
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    const comment = await Comment.findById(id)
      .populate('userId', 'username picture createdAt');
    
    if (!comment || comment.isDeleted) {
      return res.status(404).json({ message: 'Comment not found' });
    }
    
    const commentObj = comment.toObject();
    if (req.user) {
      commentObj.userVote = comment.getUserVote(req.user._id);
    }
    
    res.json(commentObj);
  } catch (error) {
    console.error('Get comment error:', error);
    res.status(500).json({ message: 'Failed to fetch comment' });
  }
});

// Helper function to normalize URL
function normalizeUrl(url) {
  try {
    const urlObj = new URL(url);
    let normalized = urlObj.origin + urlObj.pathname;
    if (normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1);
    }
    return normalized.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

module.exports = router;
