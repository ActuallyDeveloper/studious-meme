"use client";

import { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/stores/appStore";
import { useAuth } from "@/contexts/AuthContext";
import { debounce } from "@/lib/utils";
import { Button, Input, Tabs, Avatar, Skeleton, EmptyState } from "@/components/ui/Elements";
import { ExploreIcon, HashIcon, UsersIcon, CloseIcon, TrendingIcon } from "@/components/ui/Icons";
import type { Profile, Post, Hashtag } from "@/types";

type SearchTab = "top" | "people" | "posts" | "tags";

interface SearchResult {
  profiles: Profile[];
  posts: Post[];
  hashtags: Hashtag[];
}

const STORAGE_KEY = "exotic_recent_searches";
const MAX_RECENT = 10;

function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function addRecentSearch(query: string) {
  if (typeof window === "undefined" || !query.trim()) return;
  const searches = getRecentSearches();
  const filtered = searches.filter((s) => s.toLowerCase() !== query.toLowerCase());
  filtered.unshift(query.trim());
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered.slice(0, MAX_RECENT)));
}

function removeRecentSearch(query: string) {
  if (typeof window === "undefined") return;
  const searches = getRecentSearches().filter((s) => s !== query);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(searches));
}

function clearRecentSearches() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

export function SearchView() {
  const { user } = useAuth();
  const { setActiveView } = useAppStore();

  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SearchTab>("top");
  const [results, setResults] = useState<SearchResult>({ profiles: [], posts: [], hashtags: [] });
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [trendingHashtags, setTrendingHashtags] = useState<Hashtag[]>([]);
  const [suggestedProfiles, setSuggestedProfiles] = useState<Profile[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const [, startSearchTransition] = useTransition();

  useEffect(() => {
    startSearchTransition(() => setRecentSearches(getRecentSearches()));
  }, []);

  const loadExploreData = useCallback(async () => {
    const [hashtagResult, profilesResult] = await Promise.all([
      supabase
        .from("hashtags")
        .select("*")
        .order("trending_score", { ascending: false })
        .limit(10),
      supabase
        .from("profiles")
        .select("*")
        .order("followers_count", { ascending: false })
        .limit(8),
    ]);

    if (hashtagResult.data) setTrendingHashtags(hashtagResult.data as Hashtag[]);
    if (profilesResult.data) setSuggestedProfiles(profilesResult.data as Profile[]);
  }, []);

  useEffect(() => {
    startSearchTransition(() => loadExploreData());
  }, [loadExploreData]);

  const performSearch = useCallback(
    async (searchQuery: string) => {
      if (!searchQuery.trim()) {
        setResults({ profiles: [], posts: [], hashtags: [] });
        setHasSearched(false);
        return;
      }

      setLoading(true);
      setHasSearched(true);

      const [profilesResult, postsResult, hashtagsResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .or(`username.ilike.%${searchQuery}%,display_name.ilike.%${searchQuery}%`)
          .limit(20),
        supabase
          .from("posts")
          .select("*, profile:profiles!user_id(*)")
          .ilike("content", `%${searchQuery}%`)
          .eq("visibility", "public")
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("hashtags")
          .select("*")
          .ilike("name", `%${searchQuery}%`)
          .order("posts_count", { ascending: false })
          .limit(10),
      ]);

      setResults({
        profiles: (profilesResult.data as Profile[]) || [],
        posts: (postsResult.data as Post[]) || [],
        hashtags: (hashtagsResult.data as Hashtag[]) || [],
      });
      setLoading(false);
    },
    []
  );

  const performSearchRef = useRef(performSearch);

  useEffect(() => {
    performSearchRef.current = performSearch;
  });

  const debouncedSearchRef = useRef<((q: string) => void) | null>(null);
  useEffect(() => {
    if (!debouncedSearchRef.current) {
      debouncedSearchRef.current = debounce((q: unknown) => performSearchRef.current(q as string), 350);
    }
  }, []);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    debouncedSearchRef.current?.(value);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      addRecentSearch(query.trim());
      setRecentSearches(getRecentSearches());
      performSearch(query.trim());
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setQuery(suggestion);
    addRecentSearch(suggestion);
    setRecentSearches(getRecentSearches());
    performSearch(suggestion);
  };

  const handleProfileClick = (_profile: Profile) => {
    setActiveView("profile");
  };

  const handleHashtagClick = (hashtag: string) => {
    handleSuggestionClick(`#${hashtag}`);
  };

  const handleRemoveRecent = (e: React.MouseEvent, item: string) => {
    e.stopPropagation();
    removeRecentSearch(item);
    setRecentSearches(getRecentSearches());
  };

  const handleClearAllRecent = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  const showSuggestions = !hasSearched && !query;

  const tabs = [
    { id: "top", label: "Top" },
    { id: "people", label: "People", count: results.profiles.length },
    { id: "posts", label: "Posts", count: results.posts.length },
    { id: "tags", label: "Tags", count: results.hashtags.length },
  ];

  const renderResults = () => {
    if (loading) {
      return (
        <div className="flex flex-col gap-4 p-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="w-10 h-10 rounded-full shrink-0" />
              <div className="flex-1">
                <Skeleton className="h-4 w-32 mb-2" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (hasSearched && results.profiles.length === 0 && results.posts.length === 0 && results.hashtags.length === 0) {
      return (
        <EmptyState
          icon={<ExploreIcon size={40} />}
          title="No results found"
          description={`We couldn't find anything for "${query}". Try different keywords.`}
        />
      );
    }

    if (activeTab === "top") {
      return (
        <div className="flex flex-col">
          {results.profiles.length > 0 && (
            <div className="px-4 pt-4">
              <h3 className="text-sm font-semibold text-neutral-500 dark:text-neutral-400 mb-3">People</h3>
              <div className="flex flex-col">
                {results.profiles.slice(0, 3).map((profile, i) => (
                  <ProfileResultItem key={profile.id} profile={profile} onClick={() => handleProfileClick(profile)} index={i} />
                ))}
              </div>
              {results.profiles.length > 3 && (
                <button
                  onClick={() => setActiveTab("people")}
                  className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white py-2 transition-colors"
                >
                  View all {results.profiles.length} people
                </button>
              )}
            </div>
          )}

          {results.hashtags.length > 0 && (
            <div className="px-4 pt-4">
              <h3 className="text-sm font-semibold text-neutral-500 dark:text-neutral-400 mb-3">Tags</h3>
              <div className="flex flex-col">
                {results.hashtags.slice(0, 3).map((tag, i) => (
                  <HashtagResultItem key={tag.id} hashtag={tag} onClick={() => handleHashtagClick(tag.name)} index={i} />
                ))}
              </div>
            </div>
          )}

          {results.posts.length > 0 && (
            <div className="px-4 pt-4">
              <h3 className="text-sm font-semibold text-neutral-500 dark:text-neutral-400 mb-3">Posts</h3>
              <div className="flex flex-col">
                {results.posts.slice(0, 5).map((post, i) => (
                  <PostResultItem key={post.id} post={post} onClick={() => setActiveView("feed")} index={i} />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (activeTab === "people") {
      return (
        <div className="flex flex-col px-4 pt-4">
          {results.profiles.length === 0 ? (
            <EmptyState icon={<UsersIcon size={32} />} title="No people found" description="Try searching for a different name or username." />
          ) : (
            results.profiles.map((profile, i) => (
              <ProfileResultItem key={profile.id} profile={profile} onClick={() => handleProfileClick(profile)} index={i} />
            ))
          )}
        </div>
      );
    }

    if (activeTab === "posts") {
      return (
        <div className="flex flex-col px-4 pt-4">
          {results.posts.length === 0 ? (
            <EmptyState icon={<ExploreIcon size={32} />} title="No posts found" description="Try searching for different keywords." />
          ) : (
            results.posts.map((post, i) => (
              <PostResultItem key={post.id} post={post} onClick={() => setActiveView("feed")} index={i} />
            ))
          )}
        </div>
      );
    }

    if (activeTab === "tags") {
      return (
        <div className="flex flex-col px-4 pt-4">
          {results.hashtags.length === 0 ? (
            <EmptyState icon={<HashIcon size={32} />} title="No tags found" description="Try searching for a different tag." />
          ) : (
            results.hashtags.map((tag, i) => (
              <HashtagResultItem key={tag.id} hashtag={tag} onClick={() => handleHashtagClick(tag.name)} index={i} />
            ))
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="sticky top-0 z-10 bg-white dark:bg-black px-4 pt-4 pb-2">
        <form onSubmit={handleSearchSubmit}>
          <div className="relative">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
              <ExploreIcon size={18} />
            </div>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search people, posts, or tags..."
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20 transition-all"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setHasSearched(false);
                  setResults({ profiles: [], posts: [], hashtags: [] });
                  inputRef.current?.focus();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
              >
                <CloseIcon size={16} />
              </button>
            )}
          </div>
        </form>

        {hasSearched && (
          <div className="mt-2">
            <Tabs tabs={tabs} activeTab={activeTab} onChange={(id) => setActiveTab(id as SearchTab)} />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {showSuggestions ? (
            <motion.div
              key="suggestions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="p-4"
            >
              {recentSearches.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-black dark:text-white">Recent Searches</h3>
                    <button
                      onClick={handleClearAllRecent}
                      className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-col">
                    {recentSearches.map((item, i) => (
                      <motion.button
                        key={item}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03, duration: 0.2 }}
                        onClick={() => handleSuggestionClick(item)}
                        className="flex items-center justify-between py-2.5 px-2 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors text-left group"
                      >
                        <span className="text-sm text-neutral-700 dark:text-neutral-300">{item}</span>
                        <button
                          onClick={(e) => handleRemoveRecent(e, item)}
                          className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-all"
                        >
                          <CloseIcon size={14} />
                        </button>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {trendingHashtags.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <TrendingIcon size={16} />
                    <h3 className="text-sm font-semibold text-black dark:text-white">Trending</h3>
                  </div>
                  <div className="flex flex-col">
                    {trendingHashtags.map((tag, i) => (
                      <motion.button
                        key={tag.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03, duration: 0.2 }}
                        onClick={() => handleHashtagClick(tag.name)}
                        className="flex items-center justify-between py-2.5 px-2 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors text-left"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-neutral-100 dark:bg-neutral-800 rounded-full flex items-center justify-center text-neutral-500">
                            <HashIcon size={14} />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-black dark:text-white">#{tag.name}</p>
                            <p className="text-xs text-neutral-500">{tag.posts_count} posts</p>
                          </div>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {suggestedProfiles.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <UsersIcon size={16} />
                    <h3 className="text-sm font-semibold text-black dark:text-white">Suggested</h3>
                  </div>
                  <div className="flex flex-col">
                    {suggestedProfiles.map((profile, i) => (
                      <ProfileResultItem key={profile.id} profile={profile} onClick={() => handleProfileClick(profile)} index={i} />
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {renderResults()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function ProfileResultItem({ profile, onClick, index }: { profile: Profile; onClick: () => void; index: number }) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      onClick={onClick}
      className="flex items-center gap-3 py-2.5 px-2 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors w-full text-left"
    >
      <Avatar src={profile.avatar_url} name={profile.display_name || profile.username} size="md" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-black dark:text-white truncate">
            {profile.display_name || profile.username}
          </p>
        </div>
        <p className="text-xs text-neutral-500 truncate">@{profile.username}</p>
      </div>
    </motion.button>
  );
}

function PostResultItem({ post, onClick, index }: { post: Post; onClick: () => void; index: number }) {
  const profile = post.profile;
  return (
    <motion.button
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      onClick={onClick}
      className="flex items-start gap-3 py-2.5 px-2 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors w-full text-left"
    >
      <Avatar src={profile?.avatar_url || ""} name={profile?.display_name || profile?.username || "User"} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-black dark:text-white">
            {profile?.display_name || profile?.username}
          </p>
          <span className="text-xs text-neutral-500">@{profile?.username}</span>
        </div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 mt-0.5">{post.content}</p>
      </div>
    </motion.button>
  );
}

function HashtagResultItem({ hashtag, onClick, index }: { hashtag: Hashtag; onClick: () => void; index: number }) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      onClick={onClick}
      className="flex items-center gap-3 py-2.5 px-2 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors w-full text-left"
    >
      <div className="w-10 h-10 bg-neutral-100 dark:bg-neutral-800 rounded-full flex items-center justify-center text-neutral-500">
        <HashIcon size={18} />
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium text-black dark:text-white">#{hashtag.name}</p>
        <p className="text-xs text-neutral-500">{hashtag.posts_count} posts</p>
      </div>
    </motion.button>
  );
}
