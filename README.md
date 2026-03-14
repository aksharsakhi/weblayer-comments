# WebLayer Comments

A full-stack Chrome extension that allows users to comment on any webpage on the internet. The extension overlays a universal comment system on top of any site, even if the site itself doesn't support comments.

## 🚀 Features

- **Floating Comment Button** - Appears on every webpage, click to open the comments sidebar
- **Page-Based Comment Threads** - Each URL has its own discussion thread
- **Nested Replies** - Reply to comments with threaded conversations
- **Upvote/Downvote System** - Reddit-style voting on comments
- **Text Highlight Comments** - Select text on any page and attach a comment to that specific section
- **Google OAuth + Email Login** - Multiple authentication options
- **Real-time Notifications** - Get notified when someone replies to your comment
- **Rate Limiting** - Spam prevention built-in
- **Responsive Design** - Works beautifully on all screen sizes

## 🏗️ Architecture

```
/weblayer-comments
├── extension/           # Chrome Extension (Manifest V3)
│   ├── manifest.json
│   ├── background.js    # Service worker
│   ├── contentScript.js # Injected into webpages
│   ├── sidebar.js       # React-based sidebar UI
│   ├── sidebar.html
│   ├── popup.html       # Extension popup
│   ├── popup.js
│   └── styles/
│       └── content.css
│
└── server/              # Node.js Backend
    ├── server.js
    ├── routes/
    │   ├── auth.js
    │   ├── comments.js
    │   ├── users.js
    │   └── notifications.js
    ├── models/
    │   ├── User.js
    │   ├── Comment.js
    │   └── Notification.js
    └── middleware/
        └── auth.js
```

## 🛠️ Tech Stack

**Frontend (Extension)**
- Chrome Extension Manifest V3
- Vanilla JavaScript (React-like patterns)
- TailwindCSS (via CDN)

**Backend**
- Node.js + Express
- MongoDB + Mongoose
- JWT Authentication
- bcryptjs for password hashing

## 📦 Installation

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- Chrome browser

### 1. Clone the Repository

```bash
git clone https://github.com/aksharsakhi/weblayer-comments.git
cd weblayer-comments
```

### 2. Setup Backend Server

```bash
cd server

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your settings
# Important: Change JWT_SECRET and MONGODB_URI

# Start MongoDB (if using local)
mongod

# Run the server
npm run dev
```

The server will start on `http://localhost:3000`

### 3. Load Chrome Extension

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (top right toggle)
3. Click "Load unpacked"
4. Select the `extension` folder from this project
5. The WebLayer Comments icon will appear in your toolbar

### 4. Configure Google OAuth (Optional)

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add your extension ID to authorized JavaScript origins
6. Update `manifest.json` with your client ID

## 🎯 Usage

1. **Browse Any Website** - The floating comment button (💬) appears in the bottom-right corner
2. **Click to Open Sidebar** - View all comments for the current page
3. **Sign In** - Create an account or use Google OAuth
4. **Post Comments** - Share your thoughts on any webpage
5. **Reply & Vote** - Engage with other users' comments
6. **Highlight Text** - Select any text and click the "Comment" button to attach a comment to that section

## 📊 Database Schema

### Users
```javascript
{
  _id: ObjectId,
  username: String,      // unique, 3-30 chars
  email: String,         // unique
  password: String,      // hashed
  googleId: String,      // optional
  picture: String,       // optional
  createdAt: Date,
  updatedAt: Date
}
```

### Comments
```javascript
{
  _id: ObjectId,
  pageUrl: String,           // normalized URL
  pageTitle: String,
  userId: ObjectId,          // ref User
  text: String,              // 1-5000 chars
  parentCommentId: ObjectId, // for replies
  highlightText: String,     // optional
  highlightPosition: Object, // optional
  upvotes: Number,
  downvotes: Number,
  voters: [{
    userId: ObjectId,
    voteType: String         // 'upvote' | 'downvote'
  }],
  isDeleted: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### Notifications
```javascript
{
  _id: ObjectId,
  recipientId: ObjectId,     // ref User
  senderId: ObjectId,        // ref User
  type: String,              // 'reply' | 'mention' | 'upvote'
  commentId: ObjectId,       // ref Comment
  pageUrl: String,
  pageTitle: String,
  message: String,
  isRead: Boolean,
  readAt: Date,
  createdAt: Date
}
```

## 🔌 API Endpoints

### Auth
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/google` - Google OAuth login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### Comments
- `GET /api/comments?pageUrl=...` - Get comments for a page
- `POST /api/comments` - Create comment
- `POST /api/comments/:id/vote` - Vote on comment
- `DELETE /api/comments/:id` - Delete comment
- `GET /api/comments/:id` - Get single comment

### Users
- `GET /api/users/stats` - Get user statistics
- `GET /api/users/:id` - Get user profile
- `GET /api/users/:id/comments` - Get user's comments
- `PUT /api/users/profile` - Update profile

### Notifications
- `GET /api/notifications` - Get notifications
- `GET /api/notifications/unread-count` - Get unread count
- `PUT /api/notifications/:id/read` - Mark as read
- `PUT /api/notifications/read-all` - Mark all as read
- `DELETE /api/notifications/:id` - Delete notification

## 🚀 Deployment

### Backend (Render, Railway, or Heroku)

1. Push to GitHub
2. Connect to Render/Railway
3. Set environment variables:
   - `MONGODB_URI` - MongoDB Atlas connection string
   - `JWT_SECRET` - Strong random string
   - `PORT` - Server port

### MongoDB Atlas

1. Create cluster at [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create database user
3. Whitelist IP addresses (or use 0.0.0.0/0 for all)
4. Get connection string and add to `MONGODB_URI`

### Update Extension

Update `API_BASE` in:
- `extension/background.js`
- `extension/sidebar.js`
- `extension/popup.js`

## 📝 Publishing to Chrome Web Store

1. **Prepare Icons**
   - Create icons: 16x16, 48x48, 128x128
   - Place in `extension/icons/`

2. **Create ZIP**
   ```bash
   cd extension
   zip -r ../weblayer-extension.zip .
   ```

3. **Upload to Chrome Web Store**
   - Go to [Chrome Developer Dashboard](https://chrome.google.com/webstore/developer/dashboard)
   - Pay one-time $5 fee
   - Click "Add new item"
   - Upload ZIP file
   - Fill in store listing:
     - Name: WebLayer Comments
     - Description: Comment on any webpage
     - Category: Productivity
     - Screenshots: Add 3-5 screenshots
   - Submit for review

4. **Privacy Policy**
   Required for extensions that collect user data. Create a privacy policy page.

## 🔒 Security Features

- Password hashing with bcrypt (12 rounds)
- JWT token authentication
- Rate limiting (100 requests/15min, 5 auth attempts/hour)
- Input validation and sanitization
- CORS protection
- Helmet.js security headers
- No XSS vulnerabilities (proper escaping)

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License - see [LICENSE](LICENSE) file

## 🙏 Acknowledgments

- Built with love for the open web
- Inspired by the desire for universal commenting

---

**Made with ❤️ by [Akshar](https://github.com/aksharsakhi)**
