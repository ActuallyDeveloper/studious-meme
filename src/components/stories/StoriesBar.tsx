"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { formatNumber } from "@/lib/utils";
import { Avatar } from "@/components/ui/Elements";
import { PlusIcon } from "@/components/ui/Icons";
import { useAppStore } from "@/stores/appStore";
import type { Story, Profile } from "@/types";

interface StoryGroup {
  user: Profile;
  stories: Story[];
  allViewed: boolean;
}

export function StoriesBar() {
  const { user, profile } = useAuth();
  const { stories, setStories } = useAppStore();
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedGroupIndex, setSelectedGroupIndex] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [, startStoriesTransition] = useTransition();

  const fetchStories = useCallback(async () => {
    const { data: storiesData } = await supabase
      .from("stories")
      .select("*")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (!storiesData) return;

    const userIds = [...new Set(storiesData.map((s) => s.user_id))];
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("*")
      .in("id", userIds);

    const profilesMap = new Map<string, Profile>();
    profilesData?.forEach((p) => profilesMap.set(p.id, p as Profile));

    let viewedStoryIds = new Set<string>();
    if (user) {
      const { data: viewsData } = await supabase
        .from("story_views")
        .select("story_id")
        .eq("viewer_id", user.id);
      viewedStoryIds = new Set(viewsData?.map((v) => v.story_id) || []);
    }

    const enrichedStories: Story[] = storiesData.map((s) => ({
      ...(s as Story),
      profile: profilesMap.get(s.user_id),
      is_viewed: viewedStoryIds.has(s.id),
    }));

    setStories(enrichedStories);

    const groups = new Map<string, StoryGroup>();
    for (const story of enrichedStories) {
      const existing = groups.get(story.user_id);
      if (existing) {
        existing.stories.push(story);
        if (!story.is_viewed) existing.allViewed = false;
      } else {
        groups.set(story.user_id, {
          user: story.profile!,
          stories: [story],
          allViewed: story.is_viewed || false,
        });
      }
    }

    const sortedGroups = Array.from(groups.values()).sort((a, b) => {
      if (a.allViewed !== b.allViewed) return a.allViewed ? 1 : -1;
      return (
        new Date(b.stories[0].created_at).getTime() -
        new Date(a.stories[0].created_at).getTime()
      );
    });

    setStoryGroups(sortedGroups);
  }, [user, setStories]);

  useEffect(() => {
    startStoriesTransition(() => fetchStories());
    const channel = supabase
      .channel("stories-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stories" },
        () => fetchStories()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchStories]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeft(scrollRef.current.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    scrollRef.current.scrollLeft = scrollLeft - walk;
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const openViewer = (groupIndex: number) => {
    if (isDragging) return;
    setSelectedGroupIndex(groupIndex);
    setViewerOpen(true);
  };

  const hasOwnStories = storyGroups.some(
    (g) => g.user.id === user?.id
  );

  return (
    <>
      <div className="w-full py-3">
        <div
          ref={scrollRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="flex gap-4 overflow-x-auto scrollbar-none px-4 py-1 cursor-grab active:cursor-grabbing select-none"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-1.5 shrink-0"
          >
            <button
              onClick={() => setCreateOpen(true)}
              className="relative"
            >
              <div className="w-16 h-16 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center overflow-hidden">
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-semibold text-neutral-500 dark:text-neutral-400">
                    {profile?.display_name?.charAt(0)?.toUpperCase() || "?"}
                  </span>
                )}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-black dark:bg-white flex items-center justify-center">
                <PlusIcon size={14} />
                <span className="text-white dark:text-black" />
              </div>
            </button>
            <span className="text-xs text-neutral-600 dark:text-neutral-400 truncate w-16 text-center">
              Your Story
            </span>
          </motion.div>

          {storyGroups.map((group, index) => (
            <motion.div
              key={group.user.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className="flex flex-col items-center gap-1.5 shrink-0"
            >
              <button
                onClick={() => openViewer(index)}
                className="relative"
              >
                <div
                  className={`w-16 h-16 rounded-full p-[2px] ${
                    group.allViewed
                      ? "bg-neutral-300 dark:bg-neutral-600"
                      : "story-ring"
                  }`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-black p-[2px]">
                    <Avatar
                      src={group.user.avatar_url}
                      name={group.user.display_name}
                      size="lg"
                      className="!w-full !h-full !text-sm"
                    />
                  </div>
                </div>
                {group.stories.length > 1 && (
                  <div className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-black dark:bg-white text-white dark:text-black text-[10px] font-bold flex items-center justify-center">
                    {group.stories.length}
                  </div>
                )}
              </button>
              <span className="text-xs text-neutral-600 dark:text-neutral-400 truncate w-16 text-center">
                {group.user.display_name.split(" ")[0]}
              </span>
            </motion.div>
          ))}

          {storyGroups.length === 0 && !hasOwnStories && (
            <div className="flex items-center justify-center py-2 px-4">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                No stories yet. Be the first to share!
              </p>
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        .scrollbar-none::-webkit-scrollbar {
          display: none;
        }
        .story-ring {
          background: linear-gradient(
            135deg,
            #f09433 0%,
            #e6683c 25%,
            #dc2743 50%,
            #cc2366 75%,
            #bc1888 100%
          );
          animation: story-ring-spin 3s linear infinite;
        }
        @keyframes story-ring-spin {
          0% {
            background: linear-gradient(
              0deg,
              #f09433 0%,
              #e6683c 25%,
              #dc2743 50%,
              #cc2366 75%,
              #bc1888 100%
            );
          }
          25% {
            background: linear-gradient(
              90deg,
              #f09433 0%,
              #e6683c 25%,
              #dc2743 50%,
              #cc2366 75%,
              #bc1888 100%
            );
          }
          50% {
            background: linear-gradient(
              180deg,
              #f09433 0%,
              #e6683c 25%,
              #dc2743 50%,
              #cc2366 75%,
              #bc1888 100%
            );
          }
          75% {
            background: linear-gradient(
              270deg,
              #f09433 0%,
              #e6683c 25%,
              #dc2743 50%,
              #cc2366 75%,
              #bc1888 100%
            );
          }
          100% {
            background: linear-gradient(
              360deg,
              #f09433 0%,
              #e6683c 25%,
              #dc2743 50%,
              #cc2366 75%,
              #bc1888 100%
            );
          }
        }
      `}</style>

      <AnimatePresence>
        {viewerOpen && (
          <StoryViewer
            groups={storyGroups}
            initialGroupIndex={selectedGroupIndex}
            onClose={() => {
              setViewerOpen(false);
              fetchStories();
            }}
            currentUserId={user?.id || ""}
          />
        )}
        {createOpen && (
          <CreateStory onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); fetchStories(); }} />
        )}
      </AnimatePresence>
    </>
  );
}

function StoryViewer({
  groups,
  initialGroupIndex,
  onClose,
  currentUserId,
}: {
  groups: StoryGroup[];
  initialGroupIndex: number;
  onClose: () => void;
  currentUserId: string;
}) {
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);

  useEffect(() => {
    timerRef.current = Date.now();
  }, []);

  const currentGroup = groups[groupIndex];
  const currentStory = currentGroup?.stories[storyIndex];
  const isOwner = currentGroup?.user.id === currentUserId;

  const advanceStory = useCallback(() => {
    if (storyIndex < currentGroup.stories.length - 1) {
      setStoryIndex((prev) => prev + 1);
      setProgress(0);
    } else if (groupIndex < groups.length - 1) {
      setGroupIndex((prev) => prev + 1);
      setStoryIndex(0);
      setProgress(0);
    } else {
      onClose();
    }
  }, [storyIndex, groupIndex, currentGroup, groups.length, onClose]);

  const goBack = useCallback(() => {
    if (storyIndex > 0) {
      setStoryIndex((prev) => prev - 1);
      setProgress(0);
    } else if (groupIndex > 0) {
      setGroupIndex((prev) => prev - 1);
      setStoryIndex(0);
      setProgress(0);
    }
  }, [storyIndex, groupIndex]);

  useEffect(() => {
    if (!currentStory) return;

    const duration = (currentStory.duration || 5) * 1000;
    const startTime = Date.now();

    const tick = () => {
      if (isPaused) return;
      const elapsed = Date.now() - startTime + pausedTimeRef.current;
      const pct = Math.min((elapsed / duration) * 100, 100);
      setProgress(pct);
      if (pct >= 100) {
        advanceStory();
      }
    };

    intervalRef.current = setInterval(tick, 50);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [currentStory, storyIndex, groupIndex, isPaused, advanceStory]);

  useEffect(() => {
    if (!currentStory || isOwner) return;
    const recordView = async () => {
      await supabase
        .from("story_views")
        .upsert({
          story_id: currentStory.id,
          viewer_id: currentUserId,
        });
    };
    recordView();
  }, [currentStory?.id, currentUserId, isOwner]);

  const handleReply = async () => {
    if (!replyText.trim() || !currentStory || !currentUserId) return;
    setReplyText("");
  };

  const handleTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width / 3) {
      goBack();
    } else {
      advanceStory();
    }
  };

  if (!currentStory) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-black flex items-center justify-center"
    >
      <div
        className="relative w-full h-full max-w-[430px] mx-auto"
        onClick={handleTap}
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {currentStory.media_type === "image" ? (
          <img
            src={currentStory.media_url}
            alt="Story"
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
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 pointer-events-none" />

        <div className="absolute top-0 left-0 right-0 p-3 flex gap-1">
          {currentGroup.stories.map((_, idx) => (
            <div
              key={idx}
              className="flex-1 h-0.5 bg-white/30 rounded-full overflow-hidden"
            >
              <motion.div
                className="h-full bg-white rounded-full"
                style={{
                  width: idx < storyIndex ? "100%" : idx === storyIndex ? `${progress}%` : "0%",
                }}
              />
            </div>
          ))}
        </div>

        <div className="absolute top-6 left-0 right-0 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar
              src={currentGroup.user.avatar_url}
              name={currentGroup.user.display_name}
              size="sm"
            />
            <div>
              <p className="text-white text-sm font-medium">
                {currentGroup.user.display_name}
              </p>
              <p className="text-white/60 text-xs">
                {formatTimeShort(currentStory.created_at)}
              </p>
            </div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="p-2 text-white hover:text-white/80 transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {isOwner && (
          <div className="absolute bottom-24 left-4 flex items-center gap-2 text-white">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <span className="text-sm">
              {formatNumber(currentStory.views_count)} views
            </span>
          </div>
        )}

        <div
          className="absolute bottom-0 left-0 right-0 p-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="flex items-center gap-2 cursor-pointer mb-3"
            onClick={() => setShowInfo(!showInfo)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-60">
              <polyline points="17 11 12 6 7 11" />
              <polyline points="17 18 12 13 7 18" />
            </svg>
            <span className="text-white/60 text-xs">Swipe up for more</span>
          </div>

          <AnimatePresence>
            {showInfo && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mb-3"
              >
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar
                      src={currentGroup.user.avatar_url}
                      name={currentGroup.user.display_name}
                      size="md"
                    />
                    <div>
                      <p className="text-white font-medium">
                        {currentGroup.user.display_name}
                      </p>
                      <p className="text-white/60 text-sm">
                        @{currentGroup.user.username}
                      </p>
                    </div>
                  </div>
                  <p className="text-white/80 text-sm">
                    {currentGroup.user.bio || "No bio"}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {!isOwner && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Send message..."
                className="flex-1 bg-white/10 backdrop-blur-sm text-white placeholder-white/50 px-4 py-2.5 text-sm focus:outline-none rounded-full"
              />
              {replyText.trim() && (
                <motion.button
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  onClick={handleReply}
                  className="p-2.5 text-white"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </motion.button>
              )}
            </div>
          )}
        </div>

        {isPaused && !isOwner && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-16 h-16 rounded-full bg-black/40 flex items-center justify-center"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </svg>
            </motion.div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function CreateStory({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const { user } = useAuth();
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string>("");
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [duration, setDuration] = useState(5);
  const [textOverlay, setTextOverlay] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMediaFile(file);
    const url = URL.createObjectURL(file);
    setMediaPreview(url);
    setMediaType(file.type.startsWith("video") ? "video" : "image");
  };

  const handlePost = async () => {
    if (!mediaFile || !user) return;

    setUploading(true);

    try {
      const fileExt = mediaFile.name.split(".").pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("stories")
        .upload(fileName, mediaFile);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("stories")
        .getPublicUrl(fileName);

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);

      const { error: insertError } = await supabase.from("stories").insert({
        user_id: user.id,
        media_url: urlData.publicUrl,
        media_type: mediaType,
        duration: duration,
        views_count: 0,
        expires_at: expiresAt.toISOString(),
      });

      if (insertError) throw insertError;

      onCreated();
    } catch (err) {
      console.error("Error creating story:", err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white dark:bg-neutral-900 w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={onClose}
            className="text-neutral-500 hover:text-black dark:hover:text-white transition-colors text-sm"
          >
            Cancel
          </button>
          <h3 className="text-sm font-semibold text-black dark:text-white">
            Create Story
          </h3>
          <button
            onClick={handlePost}
            disabled={!mediaFile || uploading}
            className="text-sm font-semibold text-black dark:text-white disabled:opacity-40 transition-opacity"
          >
            {uploading ? "Posting..." : "Share"}
          </button>
        </div>

        <div className="relative aspect-[9/16] max-h-[60vh] bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center overflow-hidden">
          {mediaPreview ? (
            <div className="relative w-full h-full">
              {mediaType === "image" ? (
                <img
                  src={mediaPreview}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <video
                  src={mediaPreview}
                  className="w-full h-full object-cover"
                  autoPlay
                  loop
                  muted
                  playsInline
                />
              )}
              {textOverlay && (
                <div className="absolute inset-0 flex items-center justify-center p-6">
                  <p className="text-white text-2xl font-bold text-center drop-shadow-lg">
                    {textOverlay}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-3 text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
            >
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span className="text-sm">Tap to upload</span>
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs text-neutral-500 dark:text-neutral-400 mb-1 block">
              Text Overlay
            </label>
            <input
              type="text"
              value={textOverlay}
              onChange={(e) => setTextOverlay(e.target.value)}
              placeholder="Add text to your story..."
              className="w-full px-3 py-2 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white text-sm placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
            />
          </div>

          <div>
            <label className="text-xs text-neutral-500 dark:text-neutral-400 mb-1 block">
              Duration (seconds)
            </label>
            <div className="flex gap-2">
              {[3, 5, 7, 10].map((d) => (
                <button
                  key={d}
                  onClick={() => setDuration(d)}
                  className={`flex-1 py-1.5 text-sm font-medium transition-colors ${
                    duration === d
                      ? "bg-black dark:bg-white text-white dark:text-black"
                      : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                  }`}
                >
                  {d}s
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function formatTimeShort(dateString: string): string {
  const now = Date.now();
  const diff = now - new Date(dateString).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
