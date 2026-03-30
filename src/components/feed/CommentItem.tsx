"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar } from "@/components/ui/Elements";
import { HeartIcon, VerifiedIcon } from "@/components/ui/Icons";
import { supabase } from "@/lib/supabase";
import { cn, formatTimeAgo, formatNumber } from "@/lib/utils";
import type { Comment, Profile } from "@/types";

interface CommentItemProps {
  comment: Comment;
  currentUserId: string;
  depth?: number;
  onReply: (commentId: string, username: string) => void;
  onProfileClick: (userId: string) => void;
}

interface CommentWithProfile extends Comment {
  profile?: Profile;
  is_liked?: boolean;
}

export function CommentItem({
  comment,
  currentUserId,
  depth = 0,
  onReply,
  onProfileClick,
}: CommentItemProps) {
  const [isLiked, setIsLiked] = useState(comment.is_liked ?? false);
  const [likesCount, setLikesCount] = useState(comment.likes_count);
  const [replies, setReplies] = useState<CommentWithProfile[]>([]);
  const [showReplies, setShowReplies] = useState(false);
  const [repliesLoaded, setRepliesLoaded] = useState(false);
  const [isLikeAnimating, setIsLikeAnimating] = useState(false);
  const [loadingReplies, setLoadingReplies] = useState(false);

  const profile = comment.profile;
  const maxDepth = 3;

  const fetchReplies = useCallback(async () => {
    if (repliesLoaded || loadingReplies) return;
    setLoadingReplies(true);
    try {
      const { data } = await supabase
        .from("comments")
        .select("*, profile:profiles(*)")
        .eq("parent_id", comment.id)
        .order("created_at", { ascending: true })
        .limit(10);

      if (data) {
        const replyIds = data.map((r: CommentWithProfile) => r.id);
        let likedSet = new Set<string>();
        if (replyIds.length > 0) {
          const { data: likeData } = await supabase
            .from("likes")
            .select("comment_id")
            .eq("user_id", currentUserId)
            .in("comment_id", replyIds);

          likedSet = new Set(
            (likeData || []).map((l: { comment_id: string }) => l.comment_id)
          );
        }
        setReplies(
          data.map((r: CommentWithProfile) => ({
            ...r,
            is_liked: likedSet.has(r.id),
          }))
        );
        setRepliesLoaded(true);
      }
    } catch {
      // silently fail
    } finally {
      setLoadingReplies(false);
    }
  }, [comment.id, currentUserId, repliesLoaded, loadingReplies]);

  const handleLike = async () => {
    if (isLikeAnimating) return;
    setIsLikeAnimating(true);

    const newLiked = !isLiked;
    setIsLiked(newLiked);
    setLikesCount((prev) => (newLiked ? prev + 1 : prev - 1));

    try {
      if (newLiked) {
        await supabase.from("likes").insert({
          user_id: currentUserId,
          comment_id: comment.id,
        });
      } else {
        await supabase
          .from("likes")
          .delete()
          .eq("user_id", currentUserId)
          .eq("comment_id", comment.id);
      }
    } catch {
      setIsLiked(!newLiked);
      setLikesCount((prev) => (newLiked ? prev - 1 : prev + 1));
    }

    setTimeout(() => setIsLikeAnimating(false), 300);
  };

  const toggleReplies = () => {
    const willShow = !showReplies;
    setShowReplies(willShow);
    if (willShow && !repliesLoaded) {
      fetchReplies();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={cn(
        "px-4 py-3",
        depth > 0 && "ml-6 border-l border-neutral-200 dark:border-neutral-800 pl-4"
      )}
    >
      <div className="flex gap-3">
        <Avatar
          src={profile?.avatar_url || ""}
          name={profile?.display_name || "User"}
          size="sm"
          onClick={() => onProfileClick(comment.user_id)}
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onProfileClick(comment.user_id)}
              className="font-semibold text-sm text-black dark:text-white hover:underline truncate"
            >
              {profile?.display_name || "User"}
            </button>
            {profile?.is_verified && (
              <span className="text-black dark:text-white shrink-0">
                <VerifiedIcon size={14} />
              </span>
            )}
            <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0">
              @{profile?.username || "user"}
            </span>
            <span className="text-xs text-neutral-400 dark:text-neutral-500 shrink-0">
              {formatTimeAgo(comment.created_at)}
            </span>
          </div>

          <p className="text-sm text-black dark:text-white mt-1 whitespace-pre-wrap break-words">
            {comment.content}
          </p>

          <div className="flex items-center gap-4 mt-2">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleLike}
              className={cn(
                "flex items-center gap-1 text-xs transition-colors",
                isLiked
                  ? "text-red-500"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-red-500"
              )}
            >
              <motion.span
                animate={isLikeAnimating ? { scale: [1, 1.4, 1] } : {}}
                transition={{ duration: 0.3 }}
              >
                <HeartIcon size={14} filled={isLiked} />
              </motion.span>
              {likesCount > 0 && <span>{formatNumber(likesCount)}</span>}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => onReply(comment.id, profile?.username || "")}
              className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
            >
              Reply
            </motion.button>

            {comment.replies_count > 0 && depth < maxDepth && (
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={toggleReplies}
                className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
              >
                {showReplies
                  ? "Hide replies"
                  : `${formatNumber(comment.replies_count)} ${comment.replies_count === 1 ? "reply" : "replies"}`}
              </motion.button>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showReplies && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="overflow-hidden"
          >
            {loadingReplies ? (
              <div className="py-3 pl-4">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-neutral-300 dark:border-neutral-600 border-t-black dark:border-t-white rounded-full animate-spin" />
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    Loading replies...
                  </span>
                </div>
              </div>
            ) : replies.length > 0 ? (
              replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  currentUserId={currentUserId}
                  depth={depth + 1}
                  onReply={onReply}
                  onProfileClick={onProfileClick}
                />
              ))
            ) : (
              <div className="py-3 pl-4">
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  No replies yet
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
