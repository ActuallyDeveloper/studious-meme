import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Profile, Post, Story, Chat, Message, Notification, Stream, QAQuestion, Reel, ThemeMode } from "@/types";

interface AppState {
  theme: ThemeMode;
  toggleTheme: () => void;
  
  currentProfile: Profile | null;
  setCurrentProfile: (profile: Profile | null) => void;
  
  posts: Post[];
  setPosts: (posts: Post[]) => void;
  addPost: (post: Post) => void;
  updatePost: (id: string, updates: Partial<Post>) => void;
  removePost: (id: string) => void;
  
  stories: Story[];
  setStories: (stories: Story[]) => void;
  addStory: (story: Story) => void;
  
  chats: Chat[];
  setChats: (chats: Chat[]) => void;
  updateChat: (id: string, updates: Partial<Chat>) => void;
  
  activeChat: Chat | null;
  setActiveChat: (chat: Chat | null) => void;
  
  messages: Record<string, Message[]>;
  setMessages: (chatId: string, messages: Message[]) => void;
  addMessage: (chatId: string, message: Message) => void;
  
  notifications: Notification[];
  setNotifications: (notifications: Notification[]) => void;
  addNotification: (notification: Notification) => void;
  markNotificationRead: (id: string) => void;
  unreadNotificationsCount: number;
  
  streams: Stream[];
  setStreams: (streams: Stream[]) => void;
  addStream: (stream: Stream) => void;
  updateStream: (id: string, updates: Partial<Stream>) => void;
  
  qaQuestions: QAQuestion[];
  setQAQuestions: (questions: QAQuestion[]) => void;
  addQAQuestion: (question: QAQuestion) => void;
  updateQAQuestion: (id: string, updates: Partial<QAQuestion>) => void;
  
  reels: Reel[];
  setReels: (reels: Reel[]) => void;
  
  activeModal: string | null;
  modalData: Record<string, unknown>;
  openModal: (modal: string, data?: Record<string, unknown>) => void;
  closeModal: () => void;
  
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  
  activeView: string;
  setActiveView: (view: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: "dark",
      toggleTheme: () =>
        set((state) => {
          const newTheme = state.theme === "dark" ? "light" : "dark";
          if (typeof document !== "undefined") {
            document.documentElement.classList.toggle("light", newTheme === "light");
          }
          return { theme: newTheme };
        }),

      currentProfile: null,
      setCurrentProfile: (profile) => set({ currentProfile: profile }),

      posts: [],
      setPosts: (posts) => set({ posts }),
      addPost: (post) => set((state) => ({ posts: [post, ...state.posts] })),
      updatePost: (id, updates) =>
        set((state) => ({
          posts: state.posts.map((p) => (p.id === id ? { ...p, ...updates } : p)),
        })),
      removePost: (id) => set((state) => ({ posts: state.posts.filter((p) => p.id !== id) })),

      stories: [],
      setStories: (stories) => set({ stories }),
      addStory: (story) => set((state) => ({ stories: [story, ...state.stories] })),

      chats: [],
      setChats: (chats) => set({ chats }),
      updateChat: (id, updates) =>
        set((state) => ({
          chats: state.chats.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        })),

      activeChat: null,
      setActiveChat: (chat) => set({ activeChat: chat }),

      messages: {},
      setMessages: (chatId, messages) =>
        set((state) => ({ messages: { ...state.messages, [chatId]: messages } })),
      addMessage: (chatId, message) =>
        set((state) => ({
          messages: {
            ...state.messages,
            [chatId]: [...(state.messages[chatId] || []), message],
          },
        })),

      notifications: [],
      setNotifications: (notifications) => set({ notifications }),
      addNotification: (notification) =>
        set((state) => ({
          notifications: [notification, ...state.notifications],
          unreadNotificationsCount: state.unreadNotificationsCount + 1,
        })),
      markNotificationRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, is_read: true } : n
          ),
          unreadNotificationsCount: Math.max(0, state.unreadNotificationsCount - 1),
          })),
      unreadNotificationsCount: 0,

      streams: [],
      setStreams: (streams) => set({ streams }),
      addStream: (stream) => set((state) => ({ streams: [stream, ...state.streams] })),
      updateStream: (id, updates) =>
        set((state) => ({
          streams: state.streams.map((s) => (s.id === id ? { ...s, ...updates } : s)),
        })),

      qaQuestions: [],
      setQAQuestions: (questions) => set({ qaQuestions: questions }),
      addQAQuestion: (question) =>
        set((state) => ({ qaQuestions: [question, ...state.qaQuestions] })),
      updateQAQuestion: (id, updates) =>
        set((state) => ({
          qaQuestions: state.qaQuestions.map((q) => (q.id === id ? { ...q, ...updates } : q)),
        })),

      reels: [],
      setReels: (reels) => set({ reels }),

      activeModal: null,
      modalData: {},
      openModal: (modal, data = {}) => set({ activeModal: modal, modalData: data }),
      closeModal: () => set({ activeModal: null, modalData: {} }),

      sidebarOpen: true,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      activeView: "feed",
      setActiveView: (view) => set({ activeView: view }),
    }),
    {
      name: "exotic-store",
      partialize: (state) => ({ theme: state.theme }),
    }
  )
);
