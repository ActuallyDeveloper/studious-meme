# System Patterns: Exotic Social Media Platform

## Architecture Overview

### SPA (Single Page Application)
All navigation is handled via view switching within a single route (`/`). The `useAppStore.activeView` determines which component renders. No `next/router` navigation is used.

```
page.tsx (root)
├── Auth check (useAuth)
├── If not authenticated -> AuthView
└── If authenticated -> AppShell
    ├── Sidebar (desktop) / BottomNav (mobile)
    └── View switcher (AnimatePresence)
        ├── FeedView | ExploreView | StoriesView
        ├── ReelsView | MessagesView | StreamingView
        ├── QAView | AIView | NotificationsView
        ├── ProfileView | SettingsView | SearchView
```

### State Management
- **Zustand (appStore)**: Global client state (theme, active view, posts, chats, etc.)
- **AuthContext**: Supabase auth state (user, session, profile)
- **ThemeContext**: Theme toggle (wraps useAppStore)

### Data Flow
1. Components fetch data from Supabase on mount
2. Real-time subscriptions update Zustand store
3. UI re-renders from store state (no page refresh)

### Real-time Architecture
Supabase channels provide real-time updates for:
- `messages` -> new messages in chat
- `notifications` -> new notifications
- `posts` -> new posts in feed
- `streams` -> stream status changes
- `stream_chat` -> live chat messages
- `likes` -> like count updates

## Component Structure

```
components/
├── ui/Elements.tsx    - Base UI primitives (Button, Input, Avatar, Modal, etc.)
├── ui/Icons.tsx       - 40+ custom SVG icons
├── ui/ExoticLogo.tsx  - Animated brand logo
├── layout/            - AppShell, TopBar, CreatePostModal
├── feed/              - FeedView, PostCard, PostDetail, CommentItem
├── stories/           - StoriesBar, StoryViewer, CreateStory
├── explore/           - ExploreView, ReelsView
├── messages/          - MessagesView, ChatView, NewChatModal
├── streaming/         - StreamingView, StreamPlayer
├── qa/                - QAView
├── ai/                - AIView
├── notifications/     - NotificationsView
├── profile/           - ProfileView
├── settings/          - SettingsView
├── search/            - SearchView
└── auth/              - AuthView, LoginForm, RegisterForm
```

## Styling Conventions

- Tailwind CSS 4 utility classes
- `dark:` prefix for dark mode variants
- No borders, no outlines, no gradients
- Monochrome palette (black/white/gray)
- Framer Motion for all animations
- Responsive: `md:` for desktop, default for mobile
