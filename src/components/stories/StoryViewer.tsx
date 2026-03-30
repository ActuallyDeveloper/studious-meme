"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { formatNumber } from "@/lib/utils";
import { Avatar } from "@/components/ui/Elements";
import type { Story, Profile } from "@/types";

interface StoryViewerProps {
  storyGroups: Array<{
    user: Profile;
    stories: Story[];
    allViewed: boolean;
  }>;
  initialGroupIndex: number;
  initialStoryIndex?: number;
  isOpen: boolean;
  onClose: () => void;
}

export function StoryViewer({
  storyGroups,
  initialGroupIndex,
  initialStoryIndex = 0,
  isOpen,
  onClose,
}: StoryViewerProps) {
  const { user } = useAuth();
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(initialStoryIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const [viewCount, setViewCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef(0);

  useEffect(() => {
    lastTickRef.current = Date.now();
  }, []);

  const currentGroup = storyGroups[groupIndex];
  const currentStory = currentGroup?.stories[storyIndex];
  const isOwner = user?.id === currentGroup?.user.id;

  const advanceStory = useCallback(() => {
    elapsedRef.current = 0;
    setProgress(0);

    if (storyIndex < currentGroup.stories.length - 1) {
      setStoryIndex((prev) => prev + 1);
    } else if (groupIndex < storyGroups.length - 1) {
      setGroupIndex((prev) => prev + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  }, [storyIndex, groupIndex, currentGroup, storyGroups.length, onClose]);

  const goBack = useCallback(() => {
    elapsedRef.current = 0;
    setProgress(0);

    if (storyIndex > 0) {
      setStoryIndex((prev) => prev - 1);
    } else if (groupIndex > 0) {
      const prevGroup = storyGroups[groupIndex - 1];
      setGroupIndex((prev) => prev - 1);
      setStoryIndex(prevGroup.stories.length - 1);
    }
  }, [storyIndex, groupIndex, storyGroups]);

  useEffect(() => {
    if (!isOpen || !currentStory) return;

    const duration = (currentStory.duration || 5) * 1000;
    lastTickRef.current = Date.now();

    const tick = () => {
      if (isPaused) {
        lastTickRef.current = Date.now();
        return;
      }

      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      elapsedRef.current += delta;

      const pct = Math.min((elapsedRef.current / duration) * 100, 100);
      setProgress(pct);

      if (pct >= 100) {
        advanceStory();
      }
    };

    intervalRef.current = setInterval(tick, 30);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isOpen, currentStory, storyIndex, groupIndex, isPaused, advanceStory]);

  useEffect(() => {
    if (!currentStory || !user || isOwner) return;

    const recordView = async () => {
      await supabase.from("story_views").upsert(
        {
          story_id: currentStory.id,
          viewer_id: user.id,
        },
        { onConflict: "story_id,viewer_id" }
      );

      const { data } = await supabase
        .from("story_views")
        .select("id", { count: "exact" })
        .eq("story_id", currentStory.id);

      setViewCount(data?.length || 0);
    };

    recordView();
  }, [currentStory?.id, user, isOwner]);

  useEffect(() => {
    if (!isOwner || !currentStory) return;

    const fetchViewCount = async () => {
      const { count } = await supabase
        .from("story_views")
        .select("id", { count: "exact" })
        .eq("story_id", currentStory.id);

      setViewCount(count || 0);
    };

    fetchViewCount();
  }, [currentStory?.id, isOwner, storyIndex]);

  const handleReply = async () => {
    if (!replyText.trim() || !currentStory || !user) return;

    const { data: chatData } = await supabase
      .from("chats")
      .select("id")
      .or(`and(participants.cs.{${user.id}},participants.cs.{${currentGroup.user.id}})`)
      .single();

    if (chatData) {
      await supabase.from("messages").insert({
        chat_id: chatData.id,
        sender_id: user.id,
        content: replyText,
        message_type: "text",
      });
    }

    setReplyText("");
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goBack();
      if (e.key === "ArrowRight") advanceStory();
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, goBack, advanceStory, onClose]);

  if (!isOpen || !currentStory) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="story-viewer"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-[60] bg-black flex items-center justify-center"
      >
        <div className="relative w-full h-full max-w-[430px] mx-auto overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${groupIndex}-${storyIndex}`}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0"
            >
              {currentStory.media_type === "image" ? (
                <img
                  src={currentStory.media_url}
                  alt="Story content"
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              ) : (
                <video
                  src={currentStory.media_url}
                  className="w-full h-full object-cover"
                  autoPlay
                  muted
                  playsInline
                  onEnded={advanceStory}
                />
              )}
            </motion.div>
          </AnimatePresence>

          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/50 pointer-events-none" />

          <div
            className="absolute inset-0 z-10"
            onMouseDown={() => setIsPaused(true)}
            onMouseUp={() => setIsPaused(false)}
            onTouchStart={() => setIsPaused(true)}
            onTouchEnd={() => setIsPaused(false)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              if (x < rect.width * 0.3) goBack();
              else if (x > rect.width * 0.7) advanceStory();
            }}
          />

          <div className="absolute top-0 left-0 right-0 z-20 p-3 pt-4">
            <div className="flex gap-1 mb-3">
              {currentGroup.stories.map((_, idx) => (
                <div
                  key={idx}
                  className="flex-1 h-[3px] bg-white/30 rounded-full overflow-hidden"
                >
                  <motion.div
                    className="h-full bg-white rounded-full origin-left"
                    style={{
                      width:
                        idx < storyIndex
                          ? "100%"
                          : idx === storyIndex
                          ? `${progress}%`
                          : "0%",
                    }}
                    transition={{ duration: 0 }}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar
                  src={currentGroup.user.avatar_url}
                  name={currentGroup.user.display_name}
                  size="sm"
                  onClick={() => setShowProfileInfo(!showProfileInfo)}
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-white text-sm font-medium">
                      {currentGroup.user.display_name}
                    </p>
                    {currentGroup.user.is_verified && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="#3B82F6">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                      </svg>
                    )}
                  </div>
                  <p className="text-white/60 text-xs">
                    {formatTimeAgo(currentStory.created_at)}
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-2 text-white/80 hover:text-white transition-colors"
                aria-label="Close story viewer"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showProfileInfo && (
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 20, opacity: 0 }}
                className="absolute top-24 left-4 right-4 z-30 bg-black/60 backdrop-blur-md rounded-xl p-4"
              >
                <div className="flex items-center gap-3 mb-3">
                  <Avatar
                    src={currentGroup.user.avatar_url}
                    name={currentGroup.user.display_name}
                    size="lg"
                  />
                  <div>
                    <p className="text-white font-semibold">
                      {currentGroup.user.display_name}
                    </p>
                    <p className="text-white/60 text-sm">
                      @{currentGroup.user.username}
                    </p>
                    <div className="flex gap-4 mt-1">
                      <span className="text-white/80 text-xs">
                        {formatNumber(currentGroup.user.followers_count)} followers
                      </span>
                      <span className="text-white/80 text-xs">
                        {formatNumber(currentGroup.user.posts_count)} posts
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-white/70 text-sm">
                  {currentGroup.user.bio || "No bio available."}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {isOwner && viewCount > 0 && (
            <div className="absolute bottom-24 left-4 z-20 flex items-center gap-2 text-white/80">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span className="text-sm">{formatNumber(viewCount)} views</span>
            </div>
          )}

          <div
            className="absolute bottom-0 left-0 right-0 z-20 p-4"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <motion.div
              className="flex items-center justify-center gap-1 mb-3 cursor-pointer"
              onClick={() => setShowProfileInfo(!showProfileInfo)}
              whileTap={{ scale: 0.95 }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="opacity-50"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
              <span className="text-white/50 text-xs">Swipe up for more</span>
            </motion.div>

            {!isOwner && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleReply();
                  }}
                  placeholder="Send a reply..."
                  className="flex-1 bg-white/10 backdrop-blur-sm text-white placeholder-white/40 px-4 py-2.5 text-sm rounded-full focus:outline-none focus:ring-1 focus:ring-white/30"
                />
                <AnimatePresence>
                  {replyText.trim() && (
                    <motion.button
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      onClick={handleReply}
                      className="p-2.5 text-white hover:text-white/80 transition-colors"
                    >
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                      </svg>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          <AnimatePresence>
            {isPaused && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-25 flex items-center justify-center pointer-events-none"
              >
                <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                    <rect x="6" y="4" width="4" height="16" />
                    <rect x="14" y="4" width="4" height="16" />
                  </svg>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function formatTimeAgo(dateString: string): string {
  const now = Date.now();
  const diff = now - new Date(dateString).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
