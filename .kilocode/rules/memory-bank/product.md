# Product Context: Exotic Social Media Platform

## Why Exotic Exists

Social media fragmentation forces users to maintain accounts across dozens of platforms. Exotic unifies the best features from all major social platforms into one cohesive, AI-powered social network.

## Problems It Solves

1. **Platform Fragmentation**: One app replaces Instagram + Twitter + TikTok + Snapchat + Discord + Twitch + AskFM
2. **Feature Gaps**: Users no longer need to switch apps for different social interactions
3. **AI Integration**: Built-in AI assistant powered by OpenRouter with multiple model choices
4. **Real-time Everything**: Messages, notifications, likes, comments update instantly without refresh
5. **Unified Identity**: One profile, one feed, one social graph

## User Flows

### Authentication Flow
1. User opens Exotic -> sees AuthView (login/register)
2. Registers with email, username, display name, password
3. Profile created in Supabase -> redirected to feed

### Content Creation Flow
1. User taps "New Post" button (sidebar/mobile FAB)
2. CreatePostModal opens with text input + media upload
3. Selects visibility (public/followers/private)
4. Posts -> appears in feed via real-time subscription

### Stories Flow
1. User creates story (image/video with optional text)
2. Story appears in StoriesBar for 24 hours
3. Viewers see progress bar, can tap to navigate

### Messaging Flow
1. User opens Messages view
2. Selects chat from list or creates new chat
3. Messages sent/received in real-time via Supabase channels

### Q&A Flow
1. User shares their Q&A link
2. Others submit questions (optionally anonymous)
3. User answers, answers published publicly

## UX Goals

- **Zero Refresh**: All data updates in real-time
- **Instant Navigation**: SPA view switching, no page loads
- **Responsive**: Works on desktop, tablet, and mobile
- **Dark/Light Mode**: Clean monochrome design
- **Animated**: Smooth Framer Motion transitions throughout
