# Project Brief: Exotic Social Media Platform

## Purpose

Exotic is a next-generation social media platform that combines features from Instagram, Twitter/X, TikTok, Snapchat, Discord, Telegram, Twitch, Kick, Rumble, AskFM, CuriousCat, and Tellonym into one unified, AI-powered social network application.

## Target Users

- Social media users seeking a unified platform
- Content creators needing streaming + short-form video + photo sharing
- Communities wanting real-time chat + Q&A features
- Users wanting AI-powered social features

## Core Features

### Social Media (Instagram/Twitter/Snapchat style)
- Posts with text, images, videos (grid display)
- Stories (24-hour disappearing content)
- Reels (short-form vertical video feed)
- Likes, comments, bookmarks, reposts, shares
- Follow/unfollow system with follower counts
- Hashtag trending and discovery
- Explore/search with filters

### Messaging (Telegram/Discord style)
- Direct messages with real-time delivery
- Group chats
- Typing indicators and read receipts
- Message replies
- Media sharing

### Live Streaming (Twitch/Kick/Rumble style)
- Live stream creation and viewing
- Real-time viewer count
- Live chat during streams
- Stream categories

### Q&A (AskFM/CuriousCat/Tellonym style)
- Anonymous question asking
- Answer and publish Q&A
- Like questions
- Share Q&A links

### AI-Powered Features (OpenRouter)
- AI chat assistant with multiple model support
- Streaming AI responses
- Conversation history

### Core Infrastructure
- Light/dark theme (white #ffffff / black #000000)
- Real-time subscriptions (Supabase Realtime)
- SPA architecture (no page navigation, view switching)
- Responsive design (desktop, tablet, mobile)
- Custom animated SVG logo and icons

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | React framework with App Router |
| React 19 | UI library |
| TypeScript | Type safety |
| Tailwind CSS 4 | Styling |
| Framer Motion | Animations and transitions |
| Supabase | Backend (Auth, Database, Storage, Realtime) |
| Zustand | Client state management |
| OpenRouter | AI model access |

## Design System

- **Light Mode Background**: #ffffff
- **Dark Mode Background**: #000000
- **Button Background (Dark)**: #ffffff
- **Button Background (Light)**: #000000
- **Button Text (Light)**: #ffffff
- **Button Text (Dark)**: #000000
- **No borders, no outlines, no emojis, no gradients**
- Custom animated SVG logo (hexagonal design)
- Custom SVG icons throughout

## Constraints

- Package manager: Bun
- Framework: Next.js 16 + React 19 + Tailwind CSS 4
- Backend: Supabase
- All features must be real-time without page refresh
- SPA architecture - single route, view switching
