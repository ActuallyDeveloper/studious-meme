import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 40,
    },
  },
});

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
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
        };
        Insert: Omit<Database["public"]["Tables"]["profiles"]["Row"], "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
      };
      posts: {
        Row: {
          id: string;
          user_id: string;
          content: string;
          media_urls: string[];
          media_type: string;
          likes_count: number;
          comments_count: number;
          shares_count: number;
          bookmarks_count: number;
          is_pinned: boolean;
          visibility: string;
          parent_id: string | null;
          repost_of: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["posts"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["posts"]["Insert"]>;
      };
      stories: {
        Row: {
          id: string;
          user_id: string;
          media_url: string;
          media_type: string;
          duration: number;
          views_count: number;
          expires_at: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["stories"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["stories"]["Insert"]>;
      };
      messages: {
        Row: {
          id: string;
          chat_id: string;
          sender_id: string;
          content: string;
          media_url: string | null;
          message_type: string;
          is_read: boolean;
          reply_to: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["messages"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
      };
      chats: {
        Row: {
          id: string;
          is_group: boolean;
          name: string;
          avatar_url: string;
          last_message: string;
          last_message_at: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["chats"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["chats"]["Insert"]>;
      };
      streams: {
        Row: {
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
        };
        Insert: Omit<Database["public"]["Tables"]["streams"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["streams"]["Insert"]>;
      };
      qa_questions: {
        Row: {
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
        };
        Insert: Omit<Database["public"]["Tables"]["qa_questions"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["qa_questions"]["Insert"]>;
      };
      comments: {
        Row: {
          id: string;
          post_id: string;
          user_id: string;
          content: string;
          likes_count: number;
          replies_count: number;
          parent_id: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["comments"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["comments"]["Insert"]>;
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          actor_id: string;
          type: string;
          entity_type: string;
          entity_id: string;
          content: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["notifications"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
      };
      follows: {
        Row: {
          id: string;
          follower_id: string;
          following_id: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["follows"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["follows"]["Insert"]>;
      };
      likes: {
        Row: {
          id: string;
          user_id: string;
          post_id: string | null;
          comment_id: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["likes"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["likes"]["Insert"]>;
      };
      bookmarks: {
        Row: {
          id: string;
          user_id: string;
          post_id: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["bookmarks"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["bookmarks"]["Insert"]>;
      };
      reels: {
        Row: {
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
        };
        Insert: Omit<Database["public"]["Tables"]["reels"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["reels"]["Insert"]>;
      };
      hashtags: {
        Row: {
          id: string;
          name: string;
          posts_count: number;
          trending_score: number;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["hashtags"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["hashtags"]["Insert"]>;
      };
      chat_participants: {
        Row: {
          id: string;
          chat_id: string;
          user_id: string;
          joined_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["chat_participants"]["Row"], "id" | "joined_at">;
        Update: Partial<Database["public"]["Tables"]["chat_participants"]["Insert"]>;
      };
      stream_chat: {
        Row: {
          id: string;
          stream_id: string;
          user_id: string;
          content: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["stream_chat"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["stream_chat"]["Insert"]>;
      };
    };
  };
};
