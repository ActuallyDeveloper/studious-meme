"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { formatNumber, cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/Elements";
import { HeartIcon, CommentIcon, ShareIcon, VolumeIcon, PlayIcon, MoreIcon } from "@/components/ui/Icons";
import type { Reel, Profile, Comment } from "@/types";

interface ReelWithProfile extends Reel {
  profile?: Profile;
  is_liked?: boolean;
}

interface ReelComment extends Comment {
  profile?: Profile;
}

export function ReelsView() {
  const { user } = useAuth();
  const [reels, setReels] = useState<ReelWithProfile[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  const [, startReelsTransition] = useTransition();

  const fetchReels = useCallback(async () => {
    setLoading(true);

    const { data } = await supabase
      .from("reels")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);

    if (!data || data.length === 0) {
      setLoading(false);
      return;
    }

    const userIds = [...new Set(data.map((r) => r.user_id))];
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("*")
      .in("id", userIds);

    const profilesMap = new Map<string, Profile>();
    profilesData?.forEach((p) => profilesMap.set(p.id, p as Profile));

    let likedReelIds = new Set<string>();
    if (user) {
      const { data: likesData } = await supabase
        .from("likes")
        .select("post_id")
        .eq("user_id", user.id)
        .in(
          "post_id",
          data.map((r) => r.id)
        );
      likedReelIds = new Set(likesData?.map((l) => l.post_id) || []);
    }

    const enrichedReels: ReelWithProfile[] = data.map((r) => ({
      ...(r as Reel),
      profile: profilesMap.get(r.user_id),
      is_liked: likedReelIds.has(r.id),
    }));

    setReels(enrichedReels);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    startReelsTransition(() => fetchReels());
  }, [fetchReels]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-index"));
            if (!isNaN(idx)) setCurrentIndex(idx);
          }
        });
      },
      { root: container, threshold: 0.6 }
    );

    const items = container.querySelectorAll("[data-reel-item]");
    items.forEach((item) => observer.observe(item));

    return () => observer.disconnect();
  }, [reels]);

  const handleLike = async (reelId: string) => {
    if (!user) return;

    const reel = reels.find((r) => r.id === reelId);
    if (!reel) return;

    if (reel.is_liked) {
      setReels((prev) =>
        prev.map((r) =>
          r.id === reelId
            ? { ...r, is_liked: false, likes_count: r.likes_count - 1 }
            : r
        )
      );
      await supabase
        .from("likes")
        .delete()
        .eq("user_id", user.id)
        .eq("post_id", reelId);
    } else {
      setReels((prev) =>
        prev.map((r) =>
          r.id === reelId
            ? { ...r, is_liked: true, likes_count: r.likes_count + 1 }
            : r
        )
      );
      await supabase.from("likes").insert({
        user_id: user.id,
        post_id: reelId,
      });
    }
  };

  const handleShare = async (reel: ReelWithProfile) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Check out this reel by ${reel.profile?.display_name}`,
          text: reel.caption,
          url: window.location.href,
        });
      } catch {
        // Share cancelled
      }
    }
  };

  const openComments = (reelId: string) => {
    setActiveReelId(reelId);
    setCommentsOpen(true);
  };

  if (loading) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-black">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-white/30 border-t-white rounded-full"
        />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center bg-black text-white">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-4 opacity-40">
          <rect x="2" y="2" width="20" height="20" rx="2" />
          <path d="M7 2v4M17 2v4M2 10h20M10 16l4-2.5-4-2.5v5z" />
        </svg>
        <h3 className="text-lg font-semibold mb-2">No Reels Yet</h3>
        <p className="text-sm text-white/60">Check back later for new content</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen bg-black">
      <div
        ref={containerRef}
        className="w-full h-full overflow-y-auto snap-y snap-mandatory scrollbar-none"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {reels.map((reel, index) => (
          <ReelItem
            key={reel.id}
            reel={reel}
            index={index}
            isActive={index === currentIndex}
            onLike={handleLike}
            onComment={openComments}
            onShare={handleShare}
          />
        ))}
      </div>

      <AnimatePresence>
        {commentsOpen && activeReelId && (
          <CommentsSheet
            reelId={activeReelId}
            onClose={() => {
              setCommentsOpen(false);
              setActiveReelId(null);
            }}
          />
        )}
      </AnimatePresence>

      <style jsx global>{`
        .scrollbar-none::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  );
}

function ReelItem({
  reel,
  index,
  isActive,
  onLike,
  onComment,
  onShare,
}: {
  reel: ReelWithProfile;
  index: number;
  isActive: boolean;
  onLike: (id: string) => void;
  onComment: (id: string) => void;
  onShare: (reel: ReelWithProfile) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [doubleTapHeart, setDoubleTapHeart] = useState(false);
  const lastTapRef = useRef(0);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [, startReelTransition] = useTransition();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isActive) {
      video.play().catch(() => {});
      startReelTransition(() => {
        if (isPaused) setIsPaused(false);
      });
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [isActive]);

  useEffect(() => {
    if (!isActive || !videoRef.current) return;

    progressIntervalRef.current = setInterval(() => {
      if (videoRef.current && !videoRef.current.paused) {
        const pct =
          (videoRef.current.currentTime / videoRef.current.duration) * 100;
        setProgress(pct);
      }
    }, 100);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [isActive]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPaused(false);
    } else {
      videoRef.current.pause();
      setIsPaused(true);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(!isMuted);
  };

  const handleTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      onLike(reel.id);
      setDoubleTapHeart(true);
      setTimeout(() => setDoubleTapHeart(false), 800);
    } else {
      togglePlay();
    }
    lastTapRef.current = now;
  };

  return (
    <div
      data-reel-item
      data-index={index}
      className="w-full h-screen snap-start snap-always relative flex items-center justify-center bg-black"
    >
      <video
        ref={videoRef}
        src={reel.video_url}
        poster={reel.thumbnail_url || undefined}
        className="absolute inset-0 w-full h-full object-cover"
        loop
        muted={isMuted}
        playsInline
        preload={isActive ? "auto" : "none"}
        onClick={handleTap}
      />

      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/60 pointer-events-none" />

      <AnimatePresence>
        {doubleTapHeart && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1.2, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
          >
            <HeartIcon size={80} filled />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPaused && !doubleTapHeart && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
          >
            <div className="w-16 h-16 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
              <PlayIcon size={28} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute top-0 left-0 right-0 z-20">
        <div className="h-[2px] bg-white/20 mt-0">
          <div
            className="h-full bg-white transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="absolute top-4 left-4 right-16 z-20 flex items-center gap-3">
        <Avatar
          src={reel.profile?.avatar_url || ""}
          name={reel.profile?.display_name || "User"}
          size="sm"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-white text-sm font-semibold truncate">
              {reel.profile?.display_name || "Unknown"}
            </span>
            {reel.profile?.is_verified && (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#3B82F6">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
              </svg>
            )}
          </div>
          <span className="text-white/60 text-xs">
            @{reel.profile?.username || "user"}
          </span>
        </div>
      </div>

      <div className="absolute right-3 bottom-24 z-20 flex flex-col items-center gap-5">
        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={() => onLike(reel.id)}
          className="flex flex-col items-center gap-1"
        >
          <div className="w-11 h-11 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center">
            <HeartIcon size={24} filled={reel.is_liked || false} />
          </div>
          <span className="text-white text-xs font-medium">
            {formatNumber(reel.likes_count)}
          </span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={() => onComment(reel.id)}
          className="flex flex-col items-center gap-1"
        >
          <div className="w-11 h-11 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center">
            <CommentIcon size={24} />
          </div>
          <span className="text-white text-xs font-medium">
            {formatNumber(reel.comments_count)}
          </span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={() => onShare(reel)}
          className="flex flex-col items-center gap-1"
        >
          <div className="w-11 h-11 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center">
            <ShareIcon size={24} />
          </div>
          <span className="text-white text-xs font-medium">
            {formatNumber(reel.shares_count)}
          </span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={toggleMute}
          className="flex flex-col items-center gap-1"
        >
          <div className="w-11 h-11 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center">
            <VolumeIcon size={20} muted={isMuted} />
          </div>
        </motion.button>
      </div>

      <div className="absolute bottom-4 left-4 right-20 z-20">
        {reel.caption && (
          <p className="text-white text-sm mb-2 line-clamp-2">{reel.caption}</p>
        )}
        <div className="flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="white" className="shrink-0">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
          <div className="overflow-hidden">
            <p className="text-white/80 text-xs whitespace-nowrap animate-marquee">
              {reel.audio_name || "Original Audio"}
              {" \u00A0\u00A0\u00A0 "}
              {reel.audio_name || "Original Audio"}
            </p>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes marquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-marquee {
          display: inline-block;
          animation: marquee 8s linear infinite;
        }
      `}</style>
    </div>
  );
}

function CommentsSheet({
  reelId,
  onClose,
}: {
  reelId: string;
  onClose: () => void;
}) {
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<ReelComment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [, startCommentsTransition] = useTransition();

  const fetchComments = useCallback(async () => {
    setLoading(true);

    const { data } = await supabase
      .from("comments")
      .select("*")
      .eq("post_id", reelId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (!data) {
      setLoading(false);
      return;
    }

    const userIds = [...new Set(data.map((c) => c.user_id))];
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("*")
      .in("id", userIds);

    const profilesMap = new Map<string, Profile>();
    profilesData?.forEach((p) => profilesMap.set(p.id, p as Profile));

    const enriched: ReelComment[] = data.map((c) => ({
      ...(c as Comment),
      profile: profilesMap.get(c.user_id),
    }));

    setComments(enriched);
    setLoading(false);
  }, [reelId]);

  useEffect(() => {
    startCommentsTransition(() => fetchComments());
    setTimeout(() => inputRef.current?.focus(), 300);
  }, [fetchComments]);

  const handleSubmit = async () => {
    if (!newComment.trim() || !user || posting) return;

    setPosting(true);

    const { data, error } = await supabase
      .from("comments")
      .insert({
        post_id: reelId,
        user_id: user.id,
        content: newComment.trim(),
      })
      .select("*")
      .single();

    if (data && !error) {
      const newCommentObj: ReelComment = {
        ...(data as Comment),
        profile: profile || undefined,
      };
      setComments((prev) => [newCommentObj, ...prev]);
      setNewComment("");
    }

    setPosting(false);
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/60 z-50"
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-neutral-900 max-h-[70vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-4 py-3">
          <div className="w-10" />
          <h3 className="text-sm font-semibold text-black dark:text-white">
            {comments.length} Comments
          </h3>
          <button
            onClick={onClose}
            className="p-2 text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-2">
          {loading ? (
            <div className="flex justify-center py-8">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="w-6 h-6 border-2 border-neutral-300 dark:border-neutral-600 border-t-black dark:border-t-white rounded-full"
              />
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                No comments yet. Be the first to comment!
              </p>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              {comments.map((comment) => (
                <div key={comment.id} className="flex gap-3">
                  <Avatar
                    src={comment.profile?.avatar_url || ""}
                    name={comment.profile?.display_name || "User"}
                    size="sm"
                    className="shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-black dark:text-white">
                        {comment.profile?.display_name || "Unknown"}
                      </span>
                      <span className="text-xs text-neutral-400">
                        @{comment.profile?.username || "user"}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-700 dark:text-neutral-300 mt-0.5 break-words">
                      {comment.content}
                    </p>
                    <div className="flex items-center gap-4 mt-1.5">
                      <span className="text-xs text-neutral-400">
                        {formatTimeAgo(comment.created_at)}
                      </span>
                      <button className="text-xs text-neutral-400 hover:text-black dark:hover:text-white transition-colors">
                        Reply
                      </button>
                    </div>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    className="shrink-0 text-neutral-400 hover:text-red-500 transition-colors pt-1"
                  >
                    <HeartIcon size={14} />
                  </motion.button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-white dark:bg-neutral-900">
          <div className="flex items-center gap-3">
            {profile && (
              <Avatar
                src={profile.avatar_url}
                name={profile.display_name}
                size="sm"
              />
            )}
            <input
              ref={inputRef}
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
              }}
              placeholder="Add a comment..."
              className="flex-1 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white text-sm placeholder-neutral-500 dark:placeholder-neutral-400 px-4 py-2.5 rounded-full focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
            />
            <AnimatePresence>
              {newComment.trim() && (
                <motion.button
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  onClick={handleSubmit}
                  disabled={posting}
                  className="text-black dark:text-white font-semibold text-sm disabled:opacity-40"
                >
                  {posting ? "..." : "Post"}
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function formatTimeAgo(dateString: string): string {
  const now = Date.now();
  const diff = now - new Date(dateString).getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return "just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
}
