"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, Card, Skeleton } from "@/components/ui/Elements";
import {
  HeartIcon,
  CommentIcon,
  ShareIcon,
  BookmarkIcon,
  RepostIcon,
  MoreIcon,
  VerifiedIcon,
} from "@/components/ui/Icons";
import { supabase } from "@/lib/supabase";
import { cn, formatTimeAgo, formatNumber } from "@/lib/utils";
import { useAppStore } from "@/stores/appStore";
import type { Post, Profile } from "@/types";

interface PostCardProps {
  post: Post;
  onComment: (postId: string) => void;
  onProfileClick: (userId: string) => void;
  onRepost?: (post: Post) => void;
}

function highlightContent(text: string): (string | React.JSX.Element)[] {
  const parts: (string | React.JSX.Element)[] = [];
  const regex = /(#\w+|@\w+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("#")) {
      parts.push(
        <span key={match.index} className="text-blue-500 dark:text-blue-400 cursor-pointer hover:underline">
          {token}
        </span>
      );
    } else {
      parts.push(
        <span key={match.index} className="text-blue-500 dark:text-blue-400 cursor-pointer hover:underline">
          {token}
        </span>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function PostSkeleton() {
  return (
    <div className="px-4 py-4">
      <div className="flex gap-3">
        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
        <div className="flex-1 space-y-3">
          <div className="flex gap-2 items-center">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-48 w-full" />
          <div className="flex gap-8">
            <Skeleton className="h-4 w-10" />
            <Skeleton className="h-4 w-10" />
            <Skeleton className="h-4 w-10" />
            <Skeleton className="h-4 w-10" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ImageGrid({ urls, onDoubleClick }: { urls: string[]; onDoubleClick: () => void }) {
  if (urls.length === 0) return null;

  if (urls.length === 1) {
    return (
      <div className="mt-3 rounded-lg overflow-hidden" onDoubleClick={onDoubleClick}>
        <img src={urls[0]} alt="Post media" className="w-full max-h-[500px] object-cover" />
      </div>
    );
  }

  if (urls.length === 2) {
    return (
      <div className="mt-3 grid grid-cols-2 gap-0.5 rounded-lg overflow-hidden" onDoubleClick={onDoubleClick}>
        {urls.map((url, i) => (
          <img key={i} src={url} alt={`Post media ${i + 1}`} className="w-full h-64 object-cover" />
        ))}
      </div>
    );
  }

  if (urls.length === 3) {
    return (
      <div className="mt-3 grid grid-cols-2 gap-0.5 rounded-lg overflow-hidden" onDoubleClick={onDoubleClick}>
        <img src={urls[0]} alt="Post media 1" className="w-full h-64 object-cover row-span-2" />
        <img src={urls[1]} alt="Post media 2" className="w-full h-[127px] object-cover" />
        <img src={urls[2]} alt="Post media 3" className="w-full h-[127px] object-cover" />
      </div>
    );
  }

  return (
    <div className="mt-3 grid grid-cols-2 gap-0.5 rounded-lg overflow-hidden" onDoubleClick={onDoubleClick}>
      {urls.slice(0, 4).map((url, i) => (
        <div key={i} className="relative">
          <img src={url} alt={`Post media ${i + 1}`} className="w-full h-48 object-cover" />
          {i === 3 && urls.length > 4 && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-white text-xl font-semibold">+{urls.length - 4}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function VideoPlayer({ url }: { url: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  return (
    <div className="mt-3 rounded-lg overflow-hidden relative">
      <video
        ref={videoRef}
        src={url}
        muted={isMuted}
        loop
        playsInline
        className="w-full max-h-[500px] object-cover cursor-pointer"
        onClick={togglePlay}
      />
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsMuted(!isMuted);
          }}
          className="w-8 h-8 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-black/80 transition-colors"
        >
          {isMuted ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M19.07 4.93a10 10 0 010 14.14" />
              <path d="M15.54 8.46a5 5 0 010 7.07" />
            </svg>
          )}
        </button>
      </div>
      {!isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-16 h-16 rounded-full bg-black/50 flex items-center justify-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}

function MoreMenu({
  isOpen,
  onClose,
  isOwner,
  onDelete,
  onReport,
  onCopyLink,
}: {
  isOpen: boolean;
  onClose: () => void;
  isOwner: boolean;
  onDelete: () => void;
  onReport: () => void;
  onCopyLink: () => void;
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -5 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="absolute right-0 top-8 z-50 w-56 bg-white dark:bg-neutral-900 shadow-xl rounded-lg overflow-hidden py-1"
          >
            {isOwner && (
              <button
                onClick={() => {
                  onDelete();
                  onClose();
                }}
                className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                Delete post
              </button>
            )}
            <button
              onClick={() => {
                onReport();
                onClose();
              }}
              className="w-full px-4 py-2.5 text-left text-sm text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              Report post
            </button>
            <button
              onClick={() => {
                onCopyLink();
                onClose();
              }}
              className="w-full px-4 py-2.5 text-left text-sm text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              Copy link
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function RepostIndicator({ profile }: { profile?: Profile }) {
  if (!profile) return null;
  return (
    <div className="flex items-center gap-2 px-4 pt-3 pb-1 text-neutral-500 dark:text-neutral-400 text-xs">
      <RepostIcon size={14} />
      <span>
        <span className="font-medium text-black dark:text-white">{profile.display_name}</span>{" "}
        reposted
      </span>
    </div>
  );
}

export function PostCard({ post, onComment, onProfileClick, onRepost }: PostCardProps) {
  const currentProfile = useAppStore((s) => s.currentProfile);
  const updatePost = useAppStore((s) => s.updatePost);
  const removePost = useAppStore((s) => s.removePost);

  const [isLiked, setIsLiked] = useState(post.is_liked ?? false);
  const [isBookmarked, setIsBookmarked] = useState(post.is_bookmarked ?? false);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [commentsCount] = useState(post.comments_count);
  const [sharesCount] = useState(post.shares_count);
  const [bookmarksCount, setBookmarksCount] = useState(post.bookmarks_count);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isLikeAnimating, setIsLikeAnimating] = useState(false);

  const isOwner = currentProfile?.id === post.user_id;
  const profile = post.profile;
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const handleLike = useCallback(async () => {
    if (isLikeAnimating) return;
    setIsLikeAnimating(true);

    const newLiked = !isLiked;
    setIsLiked(newLiked);
    setLikesCount((prev) => (newLiked ? prev + 1 : prev - 1));
    updatePost(post.id, {
      likes_count: newLiked ? post.likes_count + 1 : post.likes_count - 1,
      is_liked: newLiked,
    });

    try {
      if (newLiked) {
        await supabase.from("likes").insert({
          user_id: currentProfile!.id,
          post_id: post.id,
        });
      } else {
        await supabase
          .from("likes")
          .delete()
          .eq("user_id", currentProfile!.id)
          .eq("post_id", post.id);
      }
    } catch {
      setIsLiked(!newLiked);
      setLikesCount((prev) => (newLiked ? prev - 1 : prev + 1));
      updatePost(post.id, {
        likes_count: post.likes_count,
        is_liked: !newLiked,
      });
    }

    setTimeout(() => setIsLikeAnimating(false), 300);
  }, [isLiked, isLikeAnimating, post, currentProfile, updatePost]);

  const handleBookmark = useCallback(async () => {
    const newBookmarked = !isBookmarked;
    setIsBookmarked(newBookmarked);
    setBookmarksCount((prev) => (newBookmarked ? prev + 1 : prev - 1));
    updatePost(post.id, {
      bookmarks_count: newBookmarked ? post.bookmarks_count + 1 : post.bookmarks_count - 1,
      is_bookmarked: newBookmarked,
    });

    try {
      if (newBookmarked) {
        await supabase.from("bookmarks").insert({
          user_id: currentProfile!.id,
          post_id: post.id,
        });
      } else {
        await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", currentProfile!.id)
          .eq("post_id", post.id);
      }
    } catch {
      setIsBookmarked(!newBookmarked);
      setBookmarksCount((prev) => (newBookmarked ? prev - 1 : prev + 1));
      updatePost(post.id, {
        bookmarks_count: post.bookmarks_count,
        is_bookmarked: !newBookmarked,
      });
    }
  }, [isBookmarked, post, currentProfile, updatePost]);

  const handleDelete = useCallback(async () => {
    try {
      await supabase.from("posts").delete().eq("id", post.id);
      removePost(post.id);
    } catch {
      // silently fail
    }
  }, [post.id, removePost]);

  const handleCopyLink = useCallback(() => {
    const url = `${window.location.origin}/post/${post.id}`;
    navigator.clipboard.writeText(url).catch(() => {});
  }, [post.id]);

  const handleReport = useCallback(() => {
    // Report functionality
  }, []);

  const handleDoubleClickImage = useCallback(() => {
    if (!isLiked) {
      handleLike();
    }
  }, [isLiked, handleLike]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <Card className="relative">
      {post.is_pinned && (
        <div className="flex items-center gap-1.5 px-4 pt-3 text-xs text-neutral-500 dark:text-neutral-400">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <path d="M16 2H8a2 2 0 00-2 2v4l-4 4 2 2 2-2h2v6l2 2 2-2v-6h2l2 2 2-2-4-4V4a2 2 0 00-2-2z" />
          </svg>
          <span className="font-medium">Pinned</span>
        </div>
      )}

      {post.repost_of && <RepostIndicator profile={profile} />}

      <div className="px-4 pt-3 pb-2">
        <div className="flex items-start gap-3">
          <Avatar
            src={profile?.avatar_url || ""}
            name={profile?.display_name || "User"}
            size="md"
            onClick={() => onProfileClick(post.user_id)}
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onProfileClick(post.user_id)}
                className="font-semibold text-sm text-black dark:text-white hover:underline truncate"
              >
                {profile?.display_name || "User"}
              </button>
              {profile?.is_verified && (
                <span className="text-black dark:text-white shrink-0">
                  <VerifiedIcon size={14} />
                </span>
              )}
              <span className="text-sm text-neutral-500 dark:text-neutral-400 shrink-0">
                @{profile?.username || "user"}
              </span>
              <span className="text-sm text-neutral-400 dark:text-neutral-500 shrink-0">
                {formatTimeAgo(post.created_at)}
              </span>
            </div>

            {post.content && (
              <p className="text-sm text-black dark:text-white mt-1 whitespace-pre-wrap break-words">
                {highlightContent(post.content)}
              </p>
            )}
          </div>

          <div className="relative shrink-0" ref={moreMenuRef}>
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="text-neutral-400 hover:text-black dark:hover:text-white transition-colors p-1"
            >
              <MoreIcon size={18} />
            </motion.button>
            <MoreMenu
              isOpen={showMoreMenu}
              onClose={() => setShowMoreMenu(false)}
              isOwner={isOwner}
              onDelete={handleDelete}
              onReport={handleReport}
              onCopyLink={handleCopyLink}
            />
          </div>
        </div>
      </div>

      {post.media_type === "image" && post.media_urls.length > 0 && (
        <div className="px-4">
          <ImageGrid urls={post.media_urls} onDoubleClick={handleDoubleClickImage} />
        </div>
      )}

      {post.media_type === "video" && post.media_urls.length > 0 && (
        <div className="px-4">
          <VideoPlayer url={post.media_urls[0]} />
        </div>
      )}

      <div className="px-4 py-2">
        <div className="flex items-center justify-between">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={handleLike}
            className={cn(
              "flex items-center gap-1.5 text-sm transition-colors group",
              isLiked ? "text-red-500" : "text-neutral-500 dark:text-neutral-400 hover:text-red-500"
            )}
          >
            <motion.span
              animate={isLikeAnimating ? { scale: [1, 1.4, 1] } : {}}
              transition={{ duration: 0.3 }}
            >
              <HeartIcon size={20} filled={isLiked} />
            </motion.span>
            {likesCount > 0 && (
              <span className={cn("text-xs", isLiked ? "text-red-500" : "")}>
                {formatNumber(likesCount)}
              </span>
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => onComment(post.id)}
            className="flex items-center gap-1.5 text-sm text-neutral-500 dark:text-neutral-400 hover:text-blue-500 transition-colors group"
          >
            <CommentIcon size={20} />
            {commentsCount > 0 && (
              <span className="text-xs">{formatNumber(commentsCount)}</span>
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => onRepost?.(post)}
            className="flex items-center gap-1.5 text-sm text-neutral-500 dark:text-neutral-400 hover:text-green-500 transition-colors group"
          >
            <RepostIcon size={20} />
            {sharesCount > 0 && (
              <span className="text-xs">{formatNumber(sharesCount)}</span>
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={handleBookmark}
            className={cn(
              "flex items-center gap-1.5 text-sm transition-colors group",
              isBookmarked
                ? "text-black dark:text-white"
                : "text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white"
            )}
          >
            <BookmarkIcon size={20} filled={isBookmarked} />
            {bookmarksCount > 0 && (
              <span className="text-xs">{formatNumber(bookmarksCount)}</span>
            )}
          </motion.button>
        </div>
      </div>
    </Card>
  );
}

PostCard.Skeleton = PostSkeleton;
