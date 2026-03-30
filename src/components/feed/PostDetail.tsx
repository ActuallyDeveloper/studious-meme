"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, Skeleton, Divider } from "@/components/ui/Elements";
import {
  HeartIcon,
  CommentIcon,
  ShareIcon,
  BookmarkIcon,
  RepostIcon,
  VerifiedIcon,
  BackIcon,
  SendIcon,
  MoreIcon,
} from "@/components/ui/Icons";
import { supabase } from "@/lib/supabase";
import { cn, formatTimeAgo, formatNumber } from "@/lib/utils";
import { useAppStore } from "@/stores/appStore";
import { CommentItem } from "./CommentItem";
import type { Post, Profile, Comment } from "@/types";

interface PostDetailProps {
  postId: string;
  onClose: () => void;
  onProfileClick: (userId: string) => void;
}

interface CommentWithProfile extends Comment {
  profile?: Profile;
  is_liked?: boolean;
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

function ImageGrid({ urls }: { urls: string[] }) {
  if (urls.length === 0) return null;

  if (urls.length === 1) {
    return (
      <div className="mt-3 rounded-lg overflow-hidden">
        <img src={urls[0]} alt="Post media" className="w-full max-h-[500px] object-cover" />
      </div>
    );
  }

  if (urls.length === 2) {
    return (
      <div className="mt-3 grid grid-cols-2 gap-0.5 rounded-lg overflow-hidden">
        {urls.map((url, i) => (
          <img key={i} src={url} alt={`Post media ${i + 1}`} className="w-full h-64 object-cover" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-3 grid grid-cols-2 gap-0.5 rounded-lg overflow-hidden">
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

function PostDetailSkeleton() {
  return (
    <div className="px-4 py-4 space-y-4">
      <div className="flex gap-3">
        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-64 w-full" />
      <div className="flex gap-8">
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-12" />
      </div>
      <Divider />
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="w-8 h-8 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PostDetail({ postId, onClose, onProfileClick }: PostDetailProps) {
  const currentProfile = useAppStore((s) => s.currentProfile);
  const updatePost = useAppStore((s) => s.updatePost);

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<CommentWithProfile[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyToUsername, setReplyToUsername] = useState("");
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [isLikeAnimating, setIsLikeAnimating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hasMoreComments, setHasMoreComments] = useState(false);
  const [commentsOffset, setCommentsOffset] = useState(0);
  const COMMENTS_LIMIT = 20;

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const commentsChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const fetchPost = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from("posts")
        .select("*, profile:profiles(*)")
        .eq("id", postId)
        .single();

      if (data && currentProfile) {
        const { data: likeData } = await supabase
          .from("likes")
          .select("id")
          .eq("user_id", currentProfile.id)
          .eq("post_id", postId)
          .maybeSingle();

        const { data: bookmarkData } = await supabase
          .from("bookmarks")
          .select("id")
          .eq("user_id", currentProfile.id)
          .eq("post_id", postId)
          .maybeSingle();

        const postData = {
          ...data,
          is_liked: !!likeData,
          is_bookmarked: !!bookmarkData,
        } as Post;

        setPost(postData);
        setIsLiked(postData.is_liked ?? false);
        setIsBookmarked(postData.is_bookmarked ?? false);
        setLikesCount(postData.likes_count);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [postId, currentProfile]);

  const fetchComments = useCallback(
    async (offset = 0, append = false) => {
      setCommentsLoading(true);
      try {
        const { data, count } = await supabase
          .from("comments")
          .select("*, profile:profiles(*)", { count: "exact" })
          .eq("post_id", postId)
          .is("parent_id", null)
          .order("created_at", { ascending: false })
          .range(offset, offset + COMMENTS_LIMIT - 1);

        if (data) {
          const commentIds = data.map((c: CommentWithProfile) => c.id);
          let likedSet = new Set<string>();
          if (commentIds.length > 0 && currentProfile) {
            const { data: likeData } = await supabase
              .from("likes")
              .select("comment_id")
              .eq("user_id", currentProfile.id)
              .in("comment_id", commentIds);

            likedSet = new Set(
              (likeData || []).map((l: { comment_id: string }) => l.comment_id)
            );
          }

          const enriched = data.map((c: CommentWithProfile) => ({
            ...c,
            is_liked: likedSet.has(c.id),
          }));

          if (append) {
            setComments((prev) => [...prev, ...enriched]);
          } else {
            setComments(enriched);
          }

          setHasMoreComments(
            count !== null && offset + COMMENTS_LIMIT < count
          );
          setCommentsOffset(offset + enriched.length);
        }
      } catch {
        // silently fail
      } finally {
        setCommentsLoading(false);
      }
    },
    [postId, currentProfile]
  );

  useEffect(() => {
    fetchPost();
    fetchComments(0, false);
  }, [fetchPost, fetchComments]);

  useEffect(() => {
    const channel = supabase
      .channel(`post-comments-${postId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "comments",
          filter: `post_id=eq.${postId}`,
        },
        async (payload) => {
          const newComment = payload.new as Comment;
          if (newComment.parent_id) return;

          const { data: profileData } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", newComment.user_id)
            .single();

          setComments((prev) => [
            {
              ...newComment,
              profile: profileData as Profile | undefined,
              is_liked: false,
            },
            ...prev,
          ]);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "comments",
          filter: `post_id=eq.${postId}`,
        },
        (payload) => {
          const oldComment = payload.old as Comment;
          setComments((prev) => prev.filter((c) => c.id !== oldComment.id));
        }
      )
      .subscribe();

    commentsChannelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [postId]);

  const handleLike = async () => {
    if (!currentProfile || !post || isLikeAnimating) return;
    setIsLikeAnimating(true);

    const newLiked = !isLiked;
    setIsLiked(newLiked);
    setLikesCount((prev) => (newLiked ? prev + 1 : prev - 1));

    try {
      if (newLiked) {
        await supabase.from("likes").insert({
          user_id: currentProfile.id,
          post_id: postId,
        });
      } else {
        await supabase
          .from("likes")
          .delete()
          .eq("user_id", currentProfile.id)
          .eq("post_id", postId);
      }
      updatePost(postId, {
        likes_count: newLiked ? post.likes_count + 1 : post.likes_count - 1,
        is_liked: newLiked,
      });
    } catch {
      setIsLiked(!newLiked);
      setLikesCount((prev) => (newLiked ? prev - 1 : prev + 1));
    }

    setTimeout(() => setIsLikeAnimating(false), 300);
  };

  const handleBookmark = async () => {
    if (!currentProfile || !post) return;
    const newBookmarked = !isBookmarked;
    setIsBookmarked(newBookmarked);

    try {
      if (newBookmarked) {
        await supabase.from("bookmarks").insert({
          user_id: currentProfile.id,
          post_id: postId,
        });
      } else {
        await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", currentProfile.id)
          .eq("post_id", postId);
      }
    } catch {
      setIsBookmarked(!newBookmarked);
    }
  };

  const handleSubmitComment = async () => {
    if (!currentProfile || !commentText.trim() || submitting) return;
    setSubmitting(true);

    try {
      await supabase.from("comments").insert({
        post_id: postId,
        user_id: currentProfile.id,
        content: commentText.trim(),
        parent_id: replyToId,
      });

      setCommentText("");
      setReplyToId(null);
      setReplyToUsername("");
    } catch {
      // silently fail
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = (commentId: string, username: string) => {
    setReplyToId(commentId);
    setReplyToUsername(username);
    setCommentText(`@${username} `);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmitComment();
    }
  };

  const cancelReply = () => {
    setReplyToId(null);
    setReplyToUsername("");
    setCommentText("");
  };

  if (loading) {
    return <PostDetailSkeleton />;
  }

  if (!post) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-neutral-500 dark:text-neutral-400">Post not found</p>
      </div>
    );
  }

  const profile = post.profile;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-3 shrink-0">
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClose}
          className="text-black dark:text-white p-1"
        >
          <BackIcon size={22} />
        </motion.button>
        <h2 className="text-lg font-semibold text-black dark:text-white">Post</h2>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="px-4 pb-3">
          <div className="flex items-start gap-3">
            <Avatar
              src={profile?.avatar_url || ""}
              name={profile?.display_name || "User"}
              size="md"
              onClick={() => onProfileClick(post.user_id)}
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => onProfileClick(post.user_id)}
                  className="font-semibold text-sm text-black dark:text-white hover:underline"
                >
                  {profile?.display_name || "User"}
                </button>
                {profile?.is_verified && (
                  <span className="text-black dark:text-white">
                    <VerifiedIcon size={14} />
                  </span>
                )}
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  @{profile?.username || "user"}
                </span>
              </div>
              <span className="text-xs text-neutral-400 dark:text-neutral-500">
                {formatTimeAgo(post.created_at)}
              </span>
            </div>
          </div>

          {post.content && (
            <p className="text-base text-black dark:text-white mt-3 whitespace-pre-wrap break-words leading-relaxed">
              {highlightContent(post.content)}
            </p>
          )}

          {post.media_type === "image" && post.media_urls.length > 0 && (
            <ImageGrid urls={post.media_urls} />
          )}

          {post.media_type === "video" && post.media_urls.length > 0 && (
            <div className="mt-3 rounded-lg overflow-hidden">
              <video
                src={post.media_urls[0]}
                controls
                className="w-full max-h-[500px] object-cover"
              />
            </div>
          )}

          <div className="flex items-center gap-4 mt-4 text-sm text-neutral-500 dark:text-neutral-400">
            {likesCount > 0 && (
              <span>
                <span className="font-semibold text-black dark:text-white">
                  {formatNumber(likesCount)}
                </span>{" "}
                likes
              </span>
            )}
            {post.comments_count > 0 && (
              <span>
                <span className="font-semibold text-black dark:text-white">
                  {formatNumber(post.comments_count)}
                </span>{" "}
                comments
              </span>
            )}
            {post.shares_count > 0 && (
              <span>
                <span className="font-semibold text-black dark:text-white">
                  {formatNumber(post.shares_count)}
                </span>{" "}
                shares
              </span>
            )}
          </div>

          <Divider className="mt-4" />

          <div className="flex items-center justify-between py-2">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleLike}
              className={cn(
                "flex items-center gap-1.5 text-sm transition-colors",
                isLiked ? "text-red-500" : "text-neutral-500 dark:text-neutral-400 hover:text-red-500"
              )}
            >
              <motion.span
                animate={isLikeAnimating ? { scale: [1, 1.4, 1] } : {}}
                transition={{ duration: 0.3 }}
              >
                <HeartIcon size={20} filled={isLiked} />
              </motion.span>
              <span className="text-xs">Like</span>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => inputRef.current?.focus()}
              className="flex items-center gap-1.5 text-sm text-neutral-500 dark:text-neutral-400 hover:text-blue-500 transition-colors"
            >
              <CommentIcon size={20} />
              <span className="text-xs">Comment</span>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.9 }}
              className="flex items-center gap-1.5 text-sm text-neutral-500 dark:text-neutral-400 hover:text-green-500 transition-colors"
            >
              <RepostIcon size={20} />
              <span className="text-xs">Repost</span>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleBookmark}
              className={cn(
                "flex items-center gap-1.5 text-sm transition-colors",
                isBookmarked
                  ? "text-black dark:text-white"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white"
              )}
            >
              <BookmarkIcon size={20} filled={isBookmarked} />
              <span className="text-xs">Save</span>
            </motion.button>
          </div>

          <Divider />
        </div>

        <div className="pb-2">
          <div className="px-4 py-3">
            <h3 className="text-sm font-semibold text-black dark:text-white">
              Comments ({formatNumber(post.comments_count)})
            </h3>
          </div>

          {commentsLoading && comments.length === 0 ? (
            <div className="px-4 space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                No comments yet. Be the first to comment.
              </p>
            </div>
          ) : (
            <AnimatePresence>
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  currentUserId={currentProfile?.id || ""}
                  onReply={handleReply}
                  onProfileClick={onProfileClick}
                />
              ))}
            </AnimatePresence>
          )}

          {hasMoreComments && (
            <div className="px-4 py-3">
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => fetchComments(commentsOffset, true)}
                className="text-sm text-blue-500 hover:text-blue-600 transition-colors"
              >
                Load more comments
              </motion.button>
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 px-4 py-3 bg-white dark:bg-neutral-900">
        <AnimatePresence>
          {replyToId && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center justify-between mb-2 px-3 py-2 bg-neutral-100 dark:bg-neutral-800 rounded-lg"
            >
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                Replying to @{replyToUsername}
              </span>
              <button
                onClick={cancelReply}
                className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white"
              >
                Cancel
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-end gap-3">
          <Avatar
            src={currentProfile?.avatar_url || ""}
            name={currentProfile?.display_name || "You"}
            size="sm"
          />
          <div className="flex-1 flex items-end gap-2 bg-neutral-100 dark:bg-neutral-800 rounded-2xl px-4 py-2">
            <textarea
              ref={inputRef}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write a comment..."
              rows={1}
              className="flex-1 bg-transparent text-sm text-black dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 resize-none focus:outline-none max-h-24"
              style={{ minHeight: "20px" }}
            />
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleSubmitComment}
              disabled={!commentText.trim() || submitting}
              className={cn(
                "shrink-0 transition-colors",
                commentText.trim()
                  ? "text-black dark:text-white"
                  : "text-neutral-400 dark:text-neutral-600"
              )}
            >
              <SendIcon size={20} />
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}
