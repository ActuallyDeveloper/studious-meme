export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  bio: string;
  website: string;
  followers_count: number;
  following_count: number;
  posts_count: number;
  is_verified: boolean;
  is_private: boolean;
  theme_color: string;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  media_urls: string[];
  media_type: "none" | "image" | "video" | "audio";
  likes_count: number;
  comments_count: number;
  shares_count: number;
  bookmarks_count: number;
  is_pinned: boolean;
  visibility: "public" | "followers" | "private";
  parent_id: string | null;
  repost_of: string | null;
  created_at: string;
  updated_at: string;
  profile?: Profile;
  is_liked?: boolean;
  is_bookmarked?: boolean;
}

export interface Story {
  id: string;
  user_id: string;
  media_url: string;
  media_type: "image" | "video";
  duration: number;
  views_count: number;
  expires_at: string;
  created_at: string;
  profile?: Profile;
  is_viewed?: boolean;
}

export interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string;
  media_url: string | null;
  message_type: "text" | "image" | "video" | "audio" | "file";
  is_read: boolean;
  reply_to: string | null;
  created_at: string;
  profile?: Profile;
}

export interface Chat {
  id: string;
  is_group: boolean;
  name: string;
  avatar_url: string;
  last_message: string;
  last_message_at: string;
  created_at: string;
  participants?: Profile[];
  unread_count?: number;
}

export interface Stream {
  id: string;
  user_id: string;
  title: string;
  category: string;
  thumbnail_url: string;
  stream_key: string;
  is_live: boolean;
  viewers_count: number;
  peak_viewers: number;
  started_at: string;
  ended_at: string | null;
  created_at: string;
  profile?: Profile;
}

export interface QAQuestion {
  id: string;
  sender_id: string | null;
  receiver_id: string;
  content: string;
  is_anonymous: boolean;
  is_answered: boolean;
  answer: string | null;
  likes_count: number;
  created_at: string;
  answered_at: string | null;
  sender_profile?: Profile;
  receiver_profile?: Profile;
  is_liked?: boolean;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  likes_count: number;
  replies_count: number;
  parent_id: string | null;
  created_at: string;
  profile?: Profile;
  is_liked?: boolean;
}

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string;
  type: "like" | "comment" | "follow" | "mention" | "repost" | "message" | "qa" | "stream" | "system";
  entity_type: string;
  entity_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  actor_profile?: Profile;
}

export interface Follow {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
  follower?: Profile;
  following?: Profile;
}

export interface Like {
  id: string;
  user_id: string;
  post_id: string | null;
  comment_id: string | null;
  created_at: string;
}

export interface Bookmark {
  id: string;
  user_id: string;
  post_id: string;
  created_at: string;
  post?: Post;
}

export interface Hashtag {
  id: string;
  name: string;
  posts_count: number;
  trending_score: number;
  created_at: string;
}

export interface Reel {
  id: string;
  user_id: string;
  video_url: string;
  thumbnail_url: string;
  caption: string;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  views_count: number;
  audio_name: string;
  created_at: string;
  profile?: Profile;
  is_liked?: boolean;
}

export interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface AIConversation {
  id: string;
  user_id: string;
  title: string;
  messages: AIMessage[];
  created_at: string;
  updated_at: string;
}

export interface StreamChatMessage {
  id: string;
  stream_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profile?: Profile;
}

export type ThemeMode = "light" | "dark";

export interface AppSettings {
  theme: ThemeMode;
  notifications_enabled: boolean;
  sound_enabled: boolean;
  language: string;
}
