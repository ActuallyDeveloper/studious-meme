"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useAppStore } from "@/stores/appStore";
import { AuthView } from "@/components/auth/AuthView";
import { AppShell } from "@/components/layout/AppShell";
import { SearchView } from "@/components/search/SearchView";
import { FeedView } from "@/components/feed/FeedView";
import { ExploreView } from "@/components/explore/ExploreView";
import { MessagesView } from "@/components/messages/MessagesView";
import { StreamingView } from "@/components/streaming/StreamingView";
import { StoriesBar } from "@/components/stories/StoriesBar";
import NotificationsView from "@/components/notifications/NotificationsView";
import AIView from "@/components/ai/AIView";
import QAView from "@/components/qa/QAView";
import ProfileView from "@/components/profile/ProfileView";
import { CreatePostModal } from "@/components/layout/CreatePostModal";
import { Skeleton, EmptyState, Button, Toggle } from "@/components/ui/Elements";
import { SettingsIcon, SunIcon, MoonIcon } from "@/components/ui/Icons";

function ReelsView() {
  return (
    <EmptyState
      icon={
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="2" />
          <path d="M7 2v4M17 2v4M2 10h20M10 16l4-2.5-4-2.5v5z" />
        </svg>
      }
      title="Reels"
      description="Short-form video content is coming soon. Stay tuned for updates."
    />
  );
}

function StoriesView() {
  return (
    <div className="p-4">
      <StoriesBar />
      <div className="mt-6">
        <EmptyState
          icon={
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
            </svg>
          }
          title="Stories"
          description="Share moments that disappear in 24 hours. Create your first story."
        />
      </div>
    </div>
  );
}

function SettingsView() {
  const { theme, toggleTheme } = useAppStore();

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold text-black dark:text-white mb-6">Settings</h1>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between py-4 px-4 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors">
          <div>
            <p className="text-sm font-medium text-black dark:text-white">Dark Mode</p>
            <p className="text-xs text-neutral-500">Toggle between light and dark theme</p>
          </div>
          <div className="flex items-center gap-3">
            <MoonIcon size={16} />
            <Toggle checked={theme === "dark"} onChange={toggleTheme} />
            <SunIcon size={16} />
          </div>
        </div>

        <div className="py-4 px-4 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors">
          <p className="text-sm font-medium text-black dark:text-white">Notifications</p>
          <p className="text-xs text-neutral-500">Manage push notification preferences</p>
        </div>

        <div className="py-4 px-4 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors">
          <p className="text-sm font-medium text-black dark:text-white">Privacy</p>
          <p className="text-xs text-neutral-500">Control who can see your content</p>
        </div>

        <div className="py-4 px-4 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors">
          <p className="text-sm font-medium text-black dark:text-white">Account</p>
          <p className="text-xs text-neutral-500">Manage your account settings and data</p>
        </div>

        <div className="py-4 px-4 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors">
          <p className="text-sm font-medium text-black dark:text-white">Language</p>
          <p className="text-xs text-neutral-500">Choose your preferred language</p>
        </div>

        <div className="py-4 px-4 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors">
          <p className="text-sm font-medium text-black dark:text-white">About</p>
          <p className="text-xs text-neutral-500">Exotic v1.0.0</p>
        </div>
      </div>
    </div>
  );
}

const viewTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.2 },
};

export default function Home() {
  const { user, loading } = useAuth();
  const { activeView } = useAppStore();
  const [showCreatePost, setShowCreatePost] = useState(false);

  const handleCreatePost = useCallback(() => {
    setShowCreatePost(true);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-black">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            className="w-10 h-10"
          >
            <svg width="40" height="40" viewBox="0 0 48 48" fill="none">
              <polygon
                points="24,2 44,14 44,34 24,46 4,34 4,14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                className="text-black dark:text-white"
              />
              <circle cx="24" cy="24" r="4" fill="currentColor" className="text-black dark:text-white" />
            </svg>
          </motion.div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading Exotic...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  const renderView = () => {
    switch (activeView) {
      case "feed":
        return <FeedView />;
      case "explore":
        return <ExploreView />;
      case "stories":
        return <StoriesView />;
      case "reels":
        return <ReelsView />;
      case "messages":
        return <MessagesView />;
      case "streaming":
        return <StreamingView />;
      case "qa":
        return <QAView profileId={user.id} />;
      case "ai":
        return <AIView />;
      case "notifications":
        return <NotificationsView />;
      case "profile":
        return <ProfileView userId={user.id} />;
      case "settings":
        return <SettingsView />;
      case "search":
        return <SearchView />;
      default:
        return <FeedView />;
    }
  };

  return (
    <>
      <AppShell onCreatePost={handleCreatePost}>
        <AnimatePresence mode="wait">
          <motion.div key={activeView} {...viewTransition} className="h-full">
            {renderView()}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <CreatePostModal isOpen={showCreatePost} onClose={() => setShowCreatePost(false)} />
    </>
  );
}
