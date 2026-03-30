"use client";

import { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useAppStore } from "@/stores/appStore";
import { cn, formatNumber, formatTimeAgo } from "@/lib/utils";
import { Button, Avatar, Badge, Card, Skeleton, EmptyState, Tabs } from "@/components/ui/Elements";
import { StreamIcon, PlusIcon, EyeIcon, UsersIcon, PlayIcon } from "@/components/ui/Icons";
import { StreamPlayer } from "./StreamPlayer";
import type { Stream, Profile } from "@/types";

const CATEGORIES = ["All", "Gaming", "Music", "Art", "Tech", "Sports", "IRL", "Education"];

interface StreamWithProfile extends Stream {
  profile: Profile;
}

export function StreamingView() {
  const { user, profile } = useAuth();
  const { streams, setStreams, updateStream } = useAppStore();
  const [selectedStream, setSelectedStream] = useState<StreamWithProfile | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [goLiveModal, setGoLiveModal] = useState(false);
  const [streamTitle, setStreamTitle] = useState("");
  const [streamCategory, setStreamCategory] = useState("Gaming");
  const [startingStream, setStartingStream] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [, startStreamsTransition] = useTransition();

  const fetchStreams = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("streams")
      .select("*")
      .eq("is_live", true)
      .order("viewers_count", { ascending: false });

    if (selectedCategory !== "All") {
      query = query.eq("category", selectedCategory);
    }

    const { data: streamData } = await query;

    if (streamData && streamData.length > 0) {
      const userIds = [...new Set(streamData.map((s) => s.user_id))];
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("*")
        .in("id", userIds);

      const profilesMap = new Map(
        (profilesData as Profile[])?.map((p) => [p.id, p]) || []
      );

      const enriched: StreamWithProfile[] = streamData.map((s) => ({
        ...s,
        profile: profilesMap.get(s.user_id) || ({} as Profile),
      }));

      setStreams(enriched);
    } else {
      setStreams([]);
    }
    setLoading(false);
  }, [selectedCategory, setStreams]);

  useEffect(() => {
    startStreamsTransition(() => fetchStreams());
  }, [fetchStreams]);

  useEffect(() => {
    const channel = supabase
      .channel("streams-realtime")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "streams",
        },
        (payload) => {
          const updated = payload.new as Stream;
          updateStream(updated.id, updated);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "streams",
        },
        async (payload) => {
          const newStream = payload.new as Stream;
          const { data: profileData } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", newStream.user_id)
            .single();

          if (profileData) {
            const enriched = { ...newStream, profile: profileData as Profile } as StreamWithProfile;
            useAppStore.getState().addStream(enriched);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "streams",
        },
        (payload) => {
          const deleted = payload.old as { id: string };
          const currentStreams = useAppStore.getState().streams;
          useAppStore.getState().setStreams(
            currentStreams.filter((s) => s.id !== deleted.id)
          );
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [updateStream]);

  const handleGoLive = async () => {
    if (!user || !streamTitle.trim() || startingStream) return;

    setStartingStream(true);

    const { data, error } = await supabase
      .from("streams")
      .insert({
        user_id: user.id,
        title: streamTitle.trim(),
        category: streamCategory,
        thumbnail_url: "",
        stream_key: crypto.randomUUID(),
        is_live: true,
        viewers_count: 0,
        peak_viewers: 0,
        started_at: new Date().toISOString(),
        ended_at: null,
      })
      .select()
      .single();

    if (data && !error) {
      const enriched = {
        ...data,
        profile: profile!,
      } as StreamWithProfile;

      setGoLiveModal(false);
      setStreamTitle("");
      setStreamCategory("Gaming");
      setSelectedStream(enriched);
    }

    setStartingStream(false);
  };

  const liveStreams = (streams as StreamWithProfile[]).filter((s) => s.is_live);

  if (selectedStream) {
    return (
      <StreamPlayer
        stream={selectedStream}
        onBack={() => setSelectedStream(null)}
      />
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 pt-5 pb-3">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-black dark:text-white">Live Streams</h1>
          <Button onClick={() => setGoLiveModal(true)}>
            <StreamIcon size={16} />
            <span className="ml-2">Go Live</span>
          </Button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={cn(
                "px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors shrink-0",
                selectedCategory === cat
                  ? "bg-black dark:bg-white text-white dark:text-black"
                  : "bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-800"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="w-full aspect-video" />
                <div className="flex gap-2">
                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : liveStreams.length === 0 ? (
          <EmptyState
            icon={<StreamIcon size={48} />}
            title="No live streams"
            description={
              selectedCategory !== "All"
                ? `No one is streaming in ${selectedCategory} right now`
                : "No one is streaming right now. Be the first to go live!"
            }
            action={
              <Button onClick={() => setGoLiveModal(true)}>
                <StreamIcon size={16} />
                <span className="ml-2">Go Live</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <AnimatePresence>
              {liveStreams.map((stream, index) => (
                <motion.div
                  key={stream.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card
                    hover
                    onClick={() => setSelectedStream(stream)}
                    className="overflow-hidden"
                  >
                    <div className="relative aspect-video bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                      {stream.thumbnail_url ? (
                        <img
                          src={stream.thumbnail_url}
                          alt={stream.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <StreamIcon size={48} />
                        </div>
                      )}
                      <div className="absolute top-2 left-2 flex items-center gap-2">
                        <Badge variant="danger">LIVE</Badge>
                        <Badge>
                          <EyeIcon size={12} />
                          <span className="ml-1">{formatNumber(stream.viewers_count)}</span>
                        </Badge>
                      </div>
                      <div className="absolute inset-0 bg-black/0 hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                        <div className="w-12 h-12 bg-black/60 rounded-full flex items-center justify-center">
                          <PlayIcon size={24} />
                        </div>
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="flex gap-2.5">
                        <Avatar
                          src={stream.profile?.avatar_url || ""}
                          name={stream.profile?.display_name || ""}
                          size="sm"
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-black dark:text-white truncate">
                            {stream.title}
                          </h3>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-xs text-neutral-500 truncate">
                              {stream.profile?.display_name || stream.profile?.username}
                            </span>
                            {stream.profile?.is_verified && (
                              <Badge variant="success" className="text-[10px] px-1 py-0">
                                Verified
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge>{stream.category}</Badge>
                            <span className="text-xs text-neutral-400">
                              Started {formatTimeAgo(stream.started_at)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {goLiveModal && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-50"
            onClick={() => setGoLiveModal(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md"
          >
            <div className="bg-white dark:bg-neutral-900 shadow-2xl p-6">
              <h2 className="text-lg font-semibold text-black dark:text-white mb-4">
                Go Live
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-black dark:text-white mb-1.5">
                    Stream Title
                  </label>
                  <input
                    type="text"
                    value={streamTitle}
                    onChange={(e) => setStreamTitle(e.target.value)}
                    placeholder="What are you streaming?"
                    className="w-full px-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-black dark:text-white mb-1.5">
                    Category
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.filter((c) => c !== "All").map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setStreamCategory(cat)}
                        className={cn(
                          "px-3 py-1.5 text-xs font-medium transition-colors",
                          streamCategory === cat
                            ? "bg-black dark:bg-white text-white dark:text-black"
                            : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <Button variant="ghost" onClick={() => setGoLiveModal(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleGoLive}
                  disabled={!streamTitle.trim()}
                  loading={startingStream}
                >
                  <StreamIcon size={16} />
                  <span className="ml-2">Start Streaming</span>
                </Button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}
