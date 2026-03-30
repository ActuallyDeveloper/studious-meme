"use client";

import { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { formatNumber, cn } from "@/lib/utils";
import { Avatar, Card, Skeleton, Input } from "@/components/ui/Elements";
import { HashIcon, TrendingIcon, UsersIcon, ExploreIcon, HeartIcon, CommentIcon } from "@/components/ui/Icons";
import type { Hashtag, Post, Profile } from "@/types";

type CategoryFilter = "trending" | "recent" | "popular";

interface ExplorePost extends Post {
  profile?: Profile;
}

export function ExploreView() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>("trending");
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);
  const [trendingHashtags, setTrendingHashtags] = useState<Hashtag[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<ExplorePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const offsetRef = useRef(0);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const [, startLoadingTransition] = useTransition();

  const fetchTrendingHashtags = useCallback(async () => {
    const { data } = await supabase
      .from("hashtags")
      .select("*")
      .order("trending_score", { ascending: false })
      .limit(10);

    if (data) setTrendingHashtags(data as Hashtag[]);
  }, []);

  const fetchSuggestedUsers = useCallback(async () => {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .order("followers_count", { ascending: false })
      .limit(6);

    if (profiles) {
      let filteredProfiles = profiles as Profile[];
      if (user) {
        const { data: followingData } = await supabase
          .from("follows")
          .select("following_id")
          .eq("follower_id", user.id);

        const followingIds = new Set(followingData?.map((f) => f.following_id) || []);
        filteredProfiles = filteredProfiles.filter(
          (p) => p.id !== user.id && !followingIds.has(p.id)
        );
      }
      setSuggestedUsers(filteredProfiles.slice(0, 5));
    }
  }, [user]);

  const fetchPosts = useCallback(
    async (filter: CategoryFilter, hashtag: string | null, query: string, reset = false) => {
      if (reset) {
        offsetRef.current = 0;
        setPosts([]);
        setHasMore(true);
      }

      const currentOffset = reset ? 0 : offsetRef.current;
      const limit = 12;

      let queryBuilder = supabase
        .from("posts")
        .select("*")
        .eq("visibility", "public")
        .range(currentOffset, currentOffset + limit - 1);

      if (hashtag) {
        const { data: hashtagData } = await supabase
          .from("hashtags")
          .select("id")
          .eq("name", hashtag)
          .single();

        if (hashtagData) {
          const { data: postIds } = await supabase
            .from("post_hashtags")
            .select("post_id")
            .eq("hashtag_id", hashtagData.id);

          const ids = postIds?.map((p) => p.post_id) || [];
          if (ids.length === 0) {
            if (reset) setPosts([]);
            setHasMore(false);
            return;
          }
          queryBuilder = supabase
            .from("posts")
            .select("*")
            .in("id", ids)
            .eq("visibility", "public")
            .range(currentOffset, currentOffset + limit - 1);
        }
      }

      if (query) {
        queryBuilder = queryBuilder.ilike("content", `%${query}%`);
      }

      switch (filter) {
        case "trending":
          queryBuilder = queryBuilder.order("likes_count", { ascending: false });
          break;
        case "recent":
          queryBuilder = queryBuilder.order("created_at", { ascending: false });
          break;
        case "popular":
          queryBuilder = queryBuilder
            .order("likes_count", { ascending: false })
            .order("comments_count", { ascending: false });
          break;
      }

      const { data } = await queryBuilder;

      if (!data || data.length === 0) {
        setHasMore(false);
        return;
      }

      const userIds = [...new Set(data.map((p) => p.user_id))];
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("*")
        .in("id", userIds);

      const profilesMap = new Map<string, Profile>();
      profilesData?.forEach((p) => profilesMap.set(p.id, p as Profile));

      let likedPostIds = new Set<string>();
      if (user) {
        const { data: likesData } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", user.id)
          .in(
            "post_id",
            data.map((p) => p.id)
          );
        likedPostIds = new Set(likesData?.map((l) => l.post_id) || []);
      }

      const enrichedPosts: ExplorePost[] = data.map((p) => ({
        ...(p as Post),
        profile: profilesMap.get(p.user_id),
        is_liked: likedPostIds.has(p.id),
      }));

      if (reset) {
        setPosts(enrichedPosts);
      } else {
        setPosts((prev) => [...prev, ...enrichedPosts]);
      }

      offsetRef.current = currentOffset + data.length;
      setHasMore(data.length === limit);
    },
    [user]
  );

  const debouncedSearch = useCallback(
    (q: string) => {
      const timer = setTimeout(() => {
        fetchPosts(activeFilter, activeHashtag, q, true);
      }, 300);
      return () => clearTimeout(timer);
    },
    [activeFilter, activeHashtag, fetchPosts]
  );

  useEffect(() => {
    startLoadingTransition(() => {
      setLoading(true);
      Promise.all([
        fetchTrendingHashtags(),
        fetchSuggestedUsers(),
        fetchPosts(activeFilter, activeHashtag, searchQuery, true),
      ]).finally(() => setLoading(false));
    });
  }, [activeFilter, activeHashtag]);

  useEffect(() => {
    const cleanup = debouncedSearch(searchQuery);
    return cleanup;
  }, [searchQuery, debouncedSearch]);

  useEffect(() => {
    if (!observerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore) {
          setLoadingMore(true);
          fetchPosts(activeFilter, activeHashtag, searchQuery).finally(() =>
            setLoadingMore(false)
          );
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, activeFilter, activeHashtag, searchQuery, fetchPosts]);

  const handleHashtagClick = (name: string) => {
    setActiveHashtag(activeHashtag === name ? null : name);
  };

  const handleFollow = async (targetUserId: string) => {
    if (!user) return;

    await supabase.from("follows").insert({
      follower_id: user.id,
      following_id: targetUserId,
    });

    setSuggestedUsers((prev) => prev.filter((u) => u.id !== targetUserId));
  };

  const filters: { id: CategoryFilter; label: string; icon: React.ReactNode }[] = [
    { id: "trending", label: "Trending", icon: <TrendingIcon size={14} /> },
    { id: "recent", label: "Recent", icon: <ExploreIcon size={14} /> },
    { id: "popular", label: "Popular", icon: <HashIcon size={14} /> },
  ];

  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-4">
      <div className="mb-4">
        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
            <ExploreIcon size={18} />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search posts, hashtags, users..."
            className="w-full pl-10 pr-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2 mb-5">
        {filters.map((filter) => (
          <button
            key={filter.id}
            onClick={() => setActiveFilter(filter.id)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-colors",
              activeFilter === filter.id
                ? "bg-black dark:bg-white text-white dark:text-black"
                : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700"
            )}
          >
            {filter.icon}
            {filter.label}
          </button>
        ))}
      </div>

      {trendingHashtags.length > 0 && !activeHashtag && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <div className="flex items-center gap-2 mb-3">
            <TrendingIcon size={16} />
            <h3 className="text-sm font-semibold text-black dark:text-white">
              Trending Hashtags
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {trendingHashtags.map((tag, index) => (
              <motion.button
                key={tag.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.03 }}
                onClick={() => handleHashtagClick(tag.name)}
                className="px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-sm hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
              >
                #{tag.name}
                <span className="text-neutral-400 dark:text-neutral-500 text-xs ml-1.5">
                  {formatNumber(tag.posts_count)}
                </span>
              </motion.button>
            ))}
          </div>
        </motion.div>
      )}

      {activeHashtag && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 flex items-center gap-2"
        >
          <span className="text-sm text-black dark:text-white font-medium">
            #{activeHashtag}
          </span>
          <button
            onClick={() => setActiveHashtag(null)}
            className="text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </motion.div>
      )}

      {suggestedUsers.length > 0 && !searchQuery && !activeHashtag && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <div className="flex items-center gap-2 mb-3">
            <UsersIcon size={16} />
            <h3 className="text-sm font-semibold text-black dark:text-white">
              Suggested for You
            </h3>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
            {suggestedUsers.map((profile, index) => (
              <motion.div
                key={profile.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="shrink-0 w-36 p-3 bg-neutral-50 dark:bg-neutral-800/50 flex flex-col items-center gap-2"
              >
                <Avatar
                  src={profile.avatar_url}
                  name={profile.display_name}
                  size="lg"
                />
                <div className="text-center">
                  <p className="text-sm font-medium text-black dark:text-white truncate w-full">
                    {profile.display_name}
                  </p>
                  <p className="text-xs text-neutral-500 truncate w-full">
                    @{profile.username}
                  </p>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {formatNumber(profile.followers_count)} followers
                  </p>
                </div>
                <button
                  onClick={() => handleFollow(profile.id)}
                  className="w-full py-1.5 text-xs font-medium bg-black dark:bg-white text-white dark:text-black hover:opacity-80 transition-opacity"
                >
                  Follow
                </button>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      <div className="mb-4">
        {loading ? (
          <div className="columns-2 sm:columns-3 gap-1">
            {Array.from({ length: 9 }).map((_, i) => (
              <Skeleton
                key={i}
                className={`w-full mb-1 ${
                  i % 3 === 0 ? "aspect-square" : i % 3 === 1 ? "aspect-[3/4]" : "aspect-[4/5]"
                }`}
              />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ExploreIcon size={48} />
            <h3 className="text-lg font-semibold text-black dark:text-white mt-4 mb-2">
              No posts found
            </h3>
            <p className="text-sm text-neutral-500">
              {searchQuery
                ? `No results for "${searchQuery}"`
                : activeHashtag
                ? `No posts with #${activeHashtag}`
                : "Try a different filter or search term"}
            </p>
          </div>
        ) : (
          <motion.div
            className="columns-2 sm:columns-3 gap-1"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: {
                  staggerChildren: 0.04,
                },
              },
            }}
          >
            {posts.map((post, index) => (
              <ExplorePostCard key={post.id} post={post} index={index} />
            ))}
          </motion.div>
        )}
      </div>

      {hasMore && (
        <div ref={observerRef} className="py-4 flex justify-center">
          {loadingMore && (
            <div className="flex gap-1">
              <motion.div
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                className="w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-600"
              />
              <motion.div
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
                className="w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-600"
              />
              <motion.div
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                className="w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-600"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ExplorePostCard({ post, index }: { post: ExplorePost; index: number }) {
  const hasMedia = post.media_urls && post.media_urls.length > 0;
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 },
      }}
      className="mb-1 break-inside-avoid relative group cursor-pointer"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {hasMedia ? (
        <div className="relative overflow-hidden">
          {post.media_type === "video" ? (
            <div className="relative">
              <video
                src={post.media_urls[0]}
                className="w-full object-cover"
                muted
                playsInline
                preload="metadata"
              />
              <div className="absolute top-2 right-2">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              </div>
            </div>
          ) : (
            <img
              src={post.media_urls[0]}
              alt={post.content || "Post"}
              className="w-full object-cover"
              loading="lazy"
            />
          )}

          <AnimatePresence>
            {hovered && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/40 flex items-center justify-center gap-6"
              >
                <div className="flex items-center gap-1.5 text-white">
                  <HeartIcon size={18} filled />
                  <span className="text-sm font-semibold">
                    {formatNumber(post.likes_count)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-white">
                  <CommentIcon size={18} />
                  <span className="text-sm font-semibold">
                    {formatNumber(post.comments_count)}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="p-4 bg-neutral-50 dark:bg-neutral-800/50 min-h-[120px]">
          <p className="text-sm text-black dark:text-white line-clamp-4">
            {post.content}
          </p>
          <div className="flex items-center gap-4 mt-3 text-neutral-500 dark:text-neutral-400 text-xs">
            <div className="flex items-center gap-1">
              <HeartIcon size={12} />
              {formatNumber(post.likes_count)}
            </div>
            <div className="flex items-center gap-1">
              <CommentIcon size={12} />
              {formatNumber(post.comments_count)}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
