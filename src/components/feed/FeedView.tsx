"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, Button, Skeleton, Tabs, Divider } from "@/components/ui/Elements";
import {
  CommentIcon,
  VerifiedIcon,
  ImageIcon,
  VideoIcon,
  CloseIcon,
  PlusIcon,
} from "@/components/ui/Icons";
import { supabase } from "@/lib/supabase";
import { cn, formatTimeAgo, formatNumber, extractHashtags } from "@/lib/utils";
import { useAppStore } from "@/stores/appStore";
import { PostCard } from "./PostCard";
import { PostDetail } from "./PostDetail";
import type { Post, Profile, Story } from "@/types";

const PAGE_SIZE = 10;

function StoriesBar({ stories, currentProfile }: { stories: Story[]; currentProfile: Profile | null }) {
  const [showCreateStory, setShowCreateStory] = useState(false);

  return (
    <div className="py-3">
      <div className="flex gap-3 overflow-x-auto px-4 scrollbar-none" style={{ scrollbarWidth: "none" }}>
        {currentProfile && (
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowCreateStory(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <div className="w-16 h-16 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center ring-2 ring-transparent hover:ring-neutral-300 dark:hover:ring-neutral-600 transition-all">
              <span className="text-neutral-500">
                <PlusIcon size={24} />
              </span>
            </div>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate w-16 text-center">
              Your story
            </span>
          </motion.div>
        )}

        {stories.map((story) => {
          const profile = story.profile;
          return (
            <motion.div
              key={story.id}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <div
                className={cn(
                  "w-16 h-16 rounded-full p-0.5",
                  story.is_viewed
                    ? "bg-neutral-300 dark:bg-neutral-600"
                    : "bg-black dark:bg-white"
                )}
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-neutral-900 p-0.5">
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.display_name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <Avatar
                      src=""
                      name={profile?.display_name || "User"}
                      size="md"
                      className="w-full h-full rounded-full"
                    />
                  )}
                </div>
              </div>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate w-16 text-center">
                {profile?.username || "user"}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function PostComposer({ currentProfile }: { currentProfile: Profile | null }) {
  const addPost = useAppStore((s) => s.addPost);
  const [content, setContent] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async () => {
    if (!currentProfile || !content.trim() || submitting) return;
    setSubmitting(true);

    try {
      const hashtags = extractHashtags(content);

      const { data, error } = await supabase
        .from("posts")
        .insert({
          user_id: currentProfile.id,
          content: content.trim(),
          media_type: "none",
          media_urls: [],
          visibility: "public",
        })
        .select("*, profile:profiles(*)")
        .single();

      if (!error && data) {
        addPost(data as Post);
        setContent("");
        setIsExpanded(false);

        if (hashtags.length > 0) {
          for (const tag of hashtags) {
            await supabase
              .from("hashtags")
              .upsert({ name: tag }, { onConflict: "name" });
          }
        }
      }
    } catch {
      // silently fail
    } finally {
      setSubmitting(false);
    }
  };

  const handleFocus = () => {
    setIsExpanded(true);
  };

  const handleCancel = () => {
    setContent("");
    setIsExpanded(false);
  };

  return (
    <div className="px-4 py-3">
      <div className="flex gap-3">
        <Avatar
          src={currentProfile?.avatar_url || ""}
          name={currentProfile?.display_name || "You"}
          size="md"
        />
        <div className="flex-1">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onFocus={handleFocus}
            placeholder="What's happening?"
            rows={isExpanded ? 4 : 2}
            className="w-full bg-transparent resize-none text-base text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none"
          />

          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-center justify-between mt-2"
              >
                <div className="flex items-center gap-1">
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    className="p-2 text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <ImageIcon size={20} />
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    className="p-2 text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <VideoIcon size={20} />
                  </motion.button>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={handleCancel}>
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSubmit}
                    disabled={!content.trim() || submitting}
                    loading={submitting}
                  >
                    Post
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <Divider className="mt-3" />
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
      {[1, 2, 3, 4].map((i) => (
        <PostCard.Skeleton key={i} />
      ))}
    </div>
  );
}

export function FeedView() {
  const currentProfile = useAppStore((s) => s.currentProfile);
  const posts = useAppStore((s) => s.posts);
  const setPosts = useAppStore((s) => s.setPosts);
  const addPost = useAppStore((s) => s.addPost);
  const updatePost = useAppStore((s) => s.updatePost);
  const removePost = useAppStore((s) => s.removePost);

  const [activeTab, setActiveTab] = useState("for-you");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [stories, setStories] = useState<Story[]>([]);

  const feedRef = useRef<HTMLDivElement>(null);
  const realtimeChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const loadingRef = useRef(false);

  const fetchPosts = useCallback(
    async (currentOffset: number, append: boolean) => {
      if (loadingRef.current) return;
      loadingRef.current = true;

      if (append) {
        setLoadingMore(true);
      }

      try {
        let query = supabase
          .from("posts")
          .select("*, profile:profiles(*)", { count: "exact" })
          .is("parent_id", null)
          .order("created_at", { ascending: false })
          .range(currentOffset, currentOffset + PAGE_SIZE - 1);

        if (activeTab === "following" && currentProfile) {
          const { data: follows } = await supabase
            .from("follows")
            .select("following_id")
            .eq("follower_id", currentProfile.id);

          const followingIds = (follows || []).map(
            (f: { following_id: string }) => f.following_id
          );
          followingIds.push(currentProfile.id);

          if (followingIds.length > 0) {
            query = query.in("user_id", followingIds);
          }
        }

        const { data, count } = await query;

        if (data) {
          let likedSet = new Set<string>();
          let bookmarkedSet = new Set<string>();

          if (currentProfile) {
            const postIds = data.map((p: Post) => p.id);
            if (postIds.length > 0) {
              const [likeRes, bookmarkRes] = await Promise.all([
                supabase
                  .from("likes")
                  .select("post_id")
                  .eq("user_id", currentProfile.id)
                  .in("post_id", postIds),
                supabase
                  .from("bookmarks")
                  .select("post_id")
                  .eq("user_id", currentProfile.id)
                  .in("post_id", postIds),
              ]);

              likedSet = new Set(
                (likeRes.data || []).map((l: { post_id: string }) => l.post_id)
              );
              bookmarkedSet = new Set(
                (bookmarkRes.data || []).map((b: { post_id: string }) => b.post_id)
              );
            }
          }

          const enrichedPosts = data.map((p: Post) => ({
            ...p,
            is_liked: likedSet.has(p.id),
            is_bookmarked: bookmarkedSet.has(p.id),
          }));

          if (append) {
            setPosts([...posts, ...enrichedPosts]);
          } else {
            setPosts(enrichedPosts);
          }

          setHasMore(count !== null && currentOffset + PAGE_SIZE < count);
          setOffset(currentOffset + enrichedPosts.length);
        }
      } catch {
        // silently fail
      } finally {
        setLoadingMore(false);
        loadingRef.current = false;
      }
    },
    [activeTab, currentProfile, posts, setPosts]
  );

  const fetchStories = useCallback(async () => {
    try {
      const { data } = await supabase
        .from("stories")
        .select("*, profile:profiles(*)")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(20);

      if (data) {
        setStories(data as Story[]);
      }
    } catch {
      // silently fail
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchPosts(0, false).finally(() => setLoading(false));
    fetchStories();
  }, [activeTab]);

  useEffect(() => {
    const channel = supabase
      .channel("feed-posts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "posts",
          filter: "parent_id=is.null",
        },
        async (payload) => {
          const newPost = payload.new as Post;
          if (posts.some((p) => p.id === newPost.id)) return;

          const { data: profileData } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", newPost.user_id)
            .single();

          const enrichedPost = {
            ...newPost,
            profile: profileData as Profile | undefined,
            is_liked: false,
            is_bookmarked: false,
          };

          addPost(enrichedPost);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "posts",
        },
        (payload) => {
          const updatedPost = payload.new as Post;
          updatePost(updatedPost.id, {
            likes_count: updatedPost.likes_count,
            comments_count: updatedPost.comments_count,
            shares_count: updatedPost.shares_count,
            bookmarks_count: updatedPost.bookmarks_count,
            content: updatedPost.content,
            is_pinned: updatedPost.is_pinned,
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "posts",
        },
        (payload) => {
          const oldPost = payload.old as { id: string };
          removePost(oldPost.id);
        }
      )
      .subscribe();

    realtimeChannelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setOffset(0);
    await fetchPosts(0, false);
    await fetchStories();
    setRefreshing(false);
  }, [fetchPosts, fetchStories]);

  const handleScroll = useCallback(() => {
    if (!feedRef.current || loadingMore || !hasMore || loadingRef.current) return;

    const { scrollTop, scrollHeight, clientHeight } = feedRef.current;
    if (scrollHeight - scrollTop - clientHeight < 300) {
      fetchPosts(offset, true);
    }
  }, [loadingMore, hasMore, offset, fetchPosts]);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const handleComment = (postId: string) => {
    setSelectedPostId(postId);
  };

  const handleProfileClick = (userId: string) => {
    // Navigate to profile
  };

  const handleRepost = async (post: Post) => {
    if (!currentProfile) return;

    try {
      await supabase.from("posts").insert({
        user_id: currentProfile.id,
        content: post.content,
        media_urls: post.media_urls,
        media_type: post.media_type,
        visibility: "public",
        repost_of: post.id,
      });
    } catch {
      // silently fail
    }
  };

  const pullDistance = useRef(0);

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0">
        <Tabs
          tabs={[
            { id: "for-you", label: "For You" },
            { id: "following", label: "Following" },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />
      </div>

      <AnimatePresence>
        {selectedPostId ? (
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="absolute inset-0 z-30 bg-white dark:bg-neutral-900"
          >
            <PostDetail
              postId={selectedPostId}
              onClose={() => setSelectedPostId(null)}
              onProfileClick={handleProfileClick}
            />
          </motion.div>
        ) : (
          <div
            ref={feedRef}
            className="flex-1 overflow-y-auto"
            style={{ overscrollBehavior: "contain" }}
          >
            <AnimatePresence>
              {refreshing && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 48, opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="flex items-center justify-center shrink-0"
                >
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="w-5 h-5 border-2 border-neutral-300 dark:border-neutral-600 border-t-black dark:border-t-white rounded-full"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <StoriesBar stories={stories} currentProfile={currentProfile} />

            <PostComposer currentProfile={currentProfile} />

            {loading ? (
              <FeedSkeleton />
            ) : posts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4">
                <div className="w-16 h-16 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                  <CommentIcon size={28} />
                </div>
                <h3 className="text-lg font-semibold text-black dark:text-white mb-2">
                  No posts yet
                </h3>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center max-w-xs">
                  {activeTab === "following"
                    ? "Follow some users to see their posts here."
                    : "Be the first to post something."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                <AnimatePresence initial={false}>
                  {posts.map((post) => (
                    <motion.div
                      key={post.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -100 }}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    >
                      <PostCard
                        post={post}
                        onComment={handleComment}
                        onProfileClick={handleProfileClick}
                        onRepost={handleRepost}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            {loadingMore && (
              <div className="flex items-center justify-center py-6">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-5 h-5 border-2 border-neutral-300 dark:border-neutral-600 border-t-black dark:border-t-white rounded-full"
                />
              </div>
            )}

            {!hasMore && posts.length > 0 && (
              <div className="py-8 text-center">
                <p className="text-sm text-neutral-400 dark:text-neutral-500">
                  You&apos;ve reached the end
                </p>
              </div>
            )}

            <div className="h-4" />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
