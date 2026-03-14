// Comment Model - MongoDB Schema

const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  pageUrl: {
    type: String,
    required: [true, 'Page URL is required'],
    index: true
  },
  pageTitle: {
    type: String,
    default: ''
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  text: {
    type: String,
    required: [true, 'Comment text is required'],
    trim: true,
    minlength: [1, 'Comment cannot be empty'],
    maxlength: [5000, 'Comment cannot exceed 5000 characters']
  },
  parentCommentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    default: null,
    index: true
  },
  highlightText: {
    type: String,
    default: null,
    maxlength: [500, 'Highlight text cannot exceed 500 characters']
  },
  highlightPosition: {
    startOffset: Number,
    endOffset: Number,
    startContainer: [Number],
    endContainer: [Number]
  },
  upvotes: {
    type: Number,
    default: 0
  },
  downvotes: {
    type: Number,
    default: 0
  },
  voters: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    voteType: {
      type: String,
      enum: ['upvote', 'downvote']
    }
  }],
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Compound indexes for efficient queries
commentSchema.index({ pageUrl: 1, createdAt: -1 });
commentSchema.index({ pageUrl: 1, upvotes: -1 });
commentSchema.index({ userId: 1, createdAt: -1 });

// Method to check if user has voted
commentSchema.methods.getUserVote = function(userId) {
  const voter = this.voters.find(v => v.userId.toString() === userId.toString());
  return voter ? voter.voteType : null;
};

// Method to add vote
commentSchema.methods.addVote = async function(userId, voteType) {
  // Check if user already voted
  const existingVoteIndex = this.voters.findIndex(
    v => v.userId.toString() === userId.toString()
  );
  
  if (existingVoteIndex !== -1) {
    const existingVote = this.voters[existingVoteIndex];
    
    // If same vote type, remove the vote
    if (existingVote.voteType === voteType) {
      this.voters.splice(existingVoteIndex, 1);
      if (voteType === 'upvote') this.upvotes -= 1;
      else this.downvotes -= 1;
    } else {
      // Change vote type
      if (voteType === 'upvote') {
        this.upvotes += 1;
        this.downvotes -= 1;
      } else {
        this.upvotes -= 1;
        this.downvotes += 1;
      }
      existingVote.voteType = voteType;
    }
  } else {
    // New vote
    this.voters.push({ userId, voteType });
    if (voteType === 'upvote') this.upvotes += 1;
    else this.downvotes += 1;
  }
  
  return this.save();
};

// Static to get comments for a page
commentSchema.statics.getPageComments = function(pageUrl) {
  return this.find({ 
    pageUrl: pageUrl.toLowerCase(),
    isDeleted: false
  })
  .populate('userId', 'username picture createdAt')
  .sort({ createdAt: -1 });
};

// Soft delete
commentSchema.methods.softDelete = function() {
  this.isDeleted = true;
  this.deletedAt = new Date();
  return this.save();
};

// Virtual for net votes
commentSchema.virtual('netVotes').get(function() {
  return this.upvotes - this.downvotes;
});

module.exports = mongoose.model('Comment', commentSchema);
