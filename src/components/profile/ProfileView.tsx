"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button, Avatar, Card, Tabs, Badge, EmptyState } from "@/components/ui/Elements";
import {
  ProfileIcon,
  CalendarIcon,
  GlobeIcon,
  VerifiedIcon,
  GridIcon,
  ListIcon,
  HeartIcon,
  CommentIcon,
  RepostIcon,
} from "@/components/ui/Icons";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/stores/appStore";
import { cn, formatTimeAgo, formatNumber } from "@/lib/utils";
import type { Profile, Post } from "@/types";

interface ProfileViewProps {
  userId?: string;
}

type ProfileTab = "posts" | "replies" | "media" | "likes";

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export default function ProfileView({ userId }: ProfileViewProps) {
  const { user, profile: ownProfile, updateProfile } = useAuth();
  const { setActiveView } = useAppStore();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [likedPosts, setLikedPosts] = useState<Post[]>([]);
  const [mediaPosts, setMediaPosts] = useState<Post[]>([]);
  const [replyPosts, setReplyPosts] = useState<Post[]>([]);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [isFollowing, setIsFollowing] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [following, setFollowing] = useState(false);
  const [stats, setStats] = useState({ posts: 0, followers: 0, following: 0 });

  const isOwnProfile = !userId || userId === user?.id;
  const targetId = userId || user?.id;

  const fetchProfile = useCallback(async () => {
    if (!targetId) return;
    setLoadingProfile(true);

    try {
      if (isOwnProfile && ownProfile) {
        setProfile(ownProfile);
        setStats({
          posts: ownProfile.posts_count,
          followers: ownProfile.followers_count,
          following: ownProfile.following_count,
        });
      } else {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", targetId)
          .single();

        if (error) throw error;
        if (data) {
          setProfile(data as Profile);
          setStats({
            posts: data.posts_count,
            followers: data.followers_count,
            following: data.following_count,
          });
        }
      }

      if (user && !isOwnProfile) {
        const { data: followData } = await supabase
          .from("follows")
          .select("id")
          .eq("follower_id", user.id)
          .eq("following_id", targetId)
          .maybeSingle();

        setIsFollowing(!!followData);
      }
    } catch (err) {
      console.error("Failed to fetch profile:", err);
    } finally {
      setLoadingProfile(false);
    }
  }, [targetId, isOwnProfile, ownProfile, user]);

  const fetchPosts = useCallback(async () => {
    if (!targetId) return;
    setLoadingPosts(true);

    try {
      const { data: userPosts, error } = await supabase
        .from("posts")
        .select("*")
        .eq("user_id", targetId)
        .is("parent_id", null)
        .is("repost_of", null)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      const allPosts = (userPosts as Post[]) || [];
      setPosts(allPosts);

      const { data: replies } = await supabase
        .from("posts")
        .select("*")
        .eq("user_id", targetId)
        .not("parent_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(50);

      setReplyPosts((replies as Post[]) || []);

      const mediaOnly = allPosts.filter(
        (p) => p.media_urls && p.media_urls.length > 0
      );
      setMediaPosts(mediaOnly);

      if (user) {
        const { data: userLikes } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", user.id)
          .not("post_id", "is", null);

        const likedIds = new Set(
          (userLikes || []).map((l) => l.post_id).filter(Boolean) as string[]
        );

        setPosts((prev) =>
          prev.map((p) => ({ ...p, is_liked: likedIds.has(p.id) }))
        );

        const { data: likedPostIds } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", targetId)
          .not("post_id", "is", null)
          .order("created_at", { ascending: false })
          .limit(50);

        if (likedPostIds && likedPostIds.length > 0) {
          const ids = likedPostIds
            .map((l) => l.post_id)
            .filter(Boolean) as string[];

          const { data: posts } = await supabase
            .from("posts")
            .select("*")
            .in("id", ids);

          if (posts) {
            setLikedPosts(
              (posts as Post[]).map((p) => ({ ...p, is_liked: true }))
            );
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch posts:", err);
    } finally {
      setLoadingPosts(false);
    }
  }, [targetId, user]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleFollow = async () => {
    if (!user || !targetId || isOwnProfile) return;
    setFollowing(true);

    try {
      if (isFollowing) {
        await supabase
          .from("follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("following_id", targetId);

        setIsFollowing(false);
        setStats((prev) => ({
          ...prev,
          followers: Math.max(0, prev.followers - 1),
        }));
      } else {
        await supabase.from("follows").insert({
          follower_id: user.id,
          following_id: targetId,
        });

        setIsFollowing(true);
        setStats((prev) => ({
          ...prev,
          followers: prev.followers + 1,
        }));
      }
    } catch (err) {
      console.error("Failed to toggle follow:", err);
    } finally {
      setFollowing(false);
    }
  };

  const handleLikePost = async (post: Post) => {
    if (!user) return;

    try {
      if (post.is_liked) {
        await supabase
          .from("likes")
          .delete()
          .eq("user_id", user.id)
          .eq("post_id", post.id);

        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, is_liked: false, likes_count: Math.max(0, p.likes_count - 1) }
              : p
          )
        );
      } else {
        await supabase.from("likes").insert({
          user_id: user.id,
          post_id: post.id,
          comment_id: null,
        });

        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, is_liked: true, likes_count: p.likes_count + 1 }
              : p
          )
        );
      }
    } catch (err) {
      console.error("Failed to toggle like:", err);
    }
  };

  const tabItems = [
    { id: "posts", label: "Posts", count: posts.length },
    { id: "replies", label: "Replies", count: replyPosts.length },
    { id: "media", label: "Media" },
    { id: "likes", label: "Likes" },
  ];

  const displayPosts =
    activeTab === "posts"
      ? posts
      : activeTab === "replies"
        ? replyPosts
        : activeTab === "media"
          ? mediaPosts
          : likedPosts;

  if (loadingProfile) {
    return (
      <div className="w-full max-w-2xl mx-auto animate-pulse">
        <div className="h-32 bg-neutral-200 dark:bg-neutral-800" />
        <div className="px-4">
          <div className="flex justify-between items-start -mt-10">
            <div className="w-20 h-20 rounded-full bg-neutral-200 dark:bg-neutral-800" />
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-6 w-32 bg-neutral-200 dark:bg-neutral-800 rounded" />
            <div className="h-4 w-24 bg-neutral-200 dark:bg-neutral-800 rounded" />
            <div className="h-4 w-full bg-neutral-200 dark:bg-neutral-800 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <EmptyState
        icon={<ProfileIcon size={40} />}
        title="Profile not found"
        description="This profile doesn't exist or has been removed."
      />
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="h-32 bg-neutral-200 dark:bg-neutral-800 relative">
        {profile.avatar_url && (
          <img
            src={profile.avatar_url}
            alt=""
            className="w-full h-full object-cover opacity-50"
          />
        )}
      </div>

      <div className="px-4">
        <div className="flex justify-between items-start -mt-10 mb-4">
          <Avatar
            src={profile.avatar_url}
            name={profile.display_name}
            size="xl"
            className="ring-4 ring-white dark:ring-black"
          />

          <div className="mt-12">
            {isOwnProfile ? (
              <Button variant="secondary" size="sm">
                Edit Profile
              </Button>
            ) : (
              <Button
                variant={isFollowing ? "secondary" : "primary"}
                size="sm"
                onClick={handleFollow}
                loading={following}
              >
                {isFollowing ? "Following" : "Follow"}
              </Button>
            )}
          </div>
        </div>

        <div className="mb-3">
          <div className="flex items-center gap-1.5">
            <h1 className="text-xl font-bold text-black dark:text-white">
              {profile.display_name}
            </h1>
            {profile.is_verified && (
              <span className="text-blue-500">
                <VerifiedIcon size={18} />
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-500">@{profile.username}</p>
        </div>

        {profile.bio && (
          <p className="text-sm text-black dark:text-white mb-3 leading-relaxed">
            {profile.bio}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500 mb-3">
          {profile.website && (
            <a
              href={profile.website.startsWith("http") ? profile.website : `https://${profile.website}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-black dark:hover:text-white transition-colors"
            >
              <GlobeIcon size={14} />
              {profile.website.replace(/^https?:\/\//, "")}
            </a>
          )}
          <span className="flex items-center gap-1">
            <CalendarIcon size={14} />
            Joined {formatDate(profile.created_at)}
          </span>
        </div>

        <div className="flex items-center gap-5 text-sm mb-4">
          <button className="hover:underline">
            <span className="font-semibold text-black dark:text-white">
              {formatNumber(stats.posts)}
            </span>{" "}
            <span className="text-neutral-500">Posts</span>
          </button>
          <button className="hover:underline">
            <span className="font-semibold text-black dark:text-white">
              {formatNumber(stats.followers)}
            </span>{" "}
            <span className="text-neutral-500">Followers</span>
          </button>
          <button className="hover:underline">
            <span className="font-semibold text-black dark:text-white">
              {formatNumber(stats.following)}
            </span>{" "}
            <span className="text-neutral-500">Following</span>
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
          <Tabs
            tabs={tabItems}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as ProfileTab)}
          />
          {activeTab === "posts" && (
            <div className="flex items-center gap-1 px-2 pb-1">
              <button
                onClick={() => setViewMode("list")}
                className={cn(
                  "p-1.5 transition-colors",
                  viewMode === "list"
                    ? "text-black dark:text-white"
                    : "text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300"
                )}
              >
                <ListIcon size={16} />
              </button>
              <button
                onClick={() => setViewMode("grid")}
                className={cn(
                  "p-1.5 transition-colors",
                  viewMode === "grid"
                    ? "text-black dark:text-white"
                    : "text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300"
                )}
              >
                <GridIcon size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mt-2">
        {loadingPosts ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-full bg-neutral-200 dark:bg-neutral-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 bg-neutral-200 dark:bg-neutral-800 rounded" />
                  <div className="h-4 w-full bg-neutral-200 dark:bg-neutral-800 rounded" />
                  <div className="h-4 w-2/3 bg-neutral-200 dark:bg-neutral-800 rounded" />
                </div>
              </div>
            </div>
          ))
        ) : displayPosts.length === 0 ? (
          <EmptyState
            title={
              activeTab === "posts"
                ? "No posts yet"
                : activeTab === "replies"
                  ? "No replies yet"
                  : activeTab === "media"
                    ? "No media yet"
                    : "No liked posts"
            }
            description={
              isOwnProfile
                ? "Your posts will appear here."
                : "This user hasn't posted anything yet."
            }
          />
        ) : viewMode === "grid" && activeTab === "posts" ? (
          <div className="grid grid-cols-3 gap-0.5">
            <AnimatePresence>
              {displayPosts.map((post, index) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.03 }}
                  className="aspect-square bg-neutral-100 dark:bg-neutral-800 relative group cursor-pointer overflow-hidden"
                >
                  {post.media_urls && post.media_urls[0] ? (
                    <img
                      src={post.media_urls[0]}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4">
                      <p className="text-xs text-neutral-500 line-clamp-3 text-center">
                        {post.content}
                      </p>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-sm">
                    <span className="flex items-center gap-1">
                      <HeartIcon size={14} filled />
                      {formatNumber(post.likes_count)}
                    </span>
                    <span className="flex items-center gap-1">
                      <CommentIcon size={14} />
                      {formatNumber(post.comments_count)}
                    </span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <AnimatePresence>
            {displayPosts.map((post, index) => (
              <motion.div
                key={post.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
              >
                <Card className="p-4">
                  <div className="flex gap-3">
                    <Avatar
                      src={profile.avatar_url}
                      name={profile.display_name}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-sm font-semibold text-black dark:text-white truncate">
                          {profile.display_name}
                        </span>
                        {profile.is_verified && (
                          <span className="text-blue-500">
                            <VerifiedIcon size={14} />
                          </span>
                        )}
                        <span className="text-xs text-neutral-400">
                          @{profile.username}
                        </span>
                        <span className="text-xs text-neutral-400">·</span>
                        <span className="text-xs text-neutral-400">
                          {formatTimeAgo(post.created_at)}
                        </span>
                      </div>

                      <p className="text-sm text-black dark:text-white mb-2 whitespace-pre-wrap">
                        {post.content}
                      </p>

                      {post.media_urls && post.media_urls.length > 0 && (
                        <div
                          className={cn(
                            "mb-2 overflow-hidden",
                            post.media_urls.length === 1
                              ? ""
                              : "grid grid-cols-2 gap-0.5"
                          )}
                        >
                          {post.media_urls.slice(0, 4).map((url, i) => (
                            <img
                              key={i}
                              src={url}
                              alt=""
                              className="w-full h-48 object-cover"
                            />
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-5 text-neutral-500">
                        <button className="flex items-center gap-1 text-xs hover:text-blue-500 transition-colors">
                          <CommentIcon size={14} />
                          {post.comments_count > 0 && formatNumber(post.comments_count)}
                        </button>
                        <button className="flex items-center gap-1 text-xs hover:text-green-500 transition-colors">
                          <RepostIcon size={14} />
                          {post.shares_count > 0 && formatNumber(post.shares_count)}
                        </button>
                        <button
                          onClick={() => handleLikePost(post)}
                          className={cn(
                            "flex items-center gap-1 text-xs transition-colors",
                            post.is_liked
                              ? "text-red-500"
                              : "hover:text-red-500"
                          )}
                        >
                          <HeartIcon size={14} filled={post.is_liked} />
                          {post.likes_count > 0 && formatNumber(post.likes_count)}
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
