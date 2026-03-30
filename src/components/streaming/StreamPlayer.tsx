"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { cn, formatNumber, truncateText } from "@/lib/utils";
import { Button, Avatar, Badge, Skeleton, ScrollArea } from "@/components/ui/Elements";
import {
  BackIcon,
  SendIcon,
  ShareIcon,
  HeartIcon,
  EyeIcon,
  UsersIcon,
  VolumeIcon,
  PlayIcon,
  PauseIcon,
  MoreIcon,
  StreamIcon,
} from "@/components/ui/Icons";
import type { Stream, Profile, StreamChatMessage } from "@/types";

interface StreamPlayerProps {
  stream: Stream & { profile: Profile };
  onBack: () => void;
}

export function StreamPlayer({ stream, onBack }: StreamPlayerProps) {
  const { user, profile } = useAuth();
  const [chatMessages, setChatMessages] = useState<(StreamChatMessage & { profile?: Profile })[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [viewersCount, setViewersCount] = useState(stream.viewers_count);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [volume, setVolume] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [, startChatTransition] = useTransition();

  const scrollToBottom = useCallback(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const fetchChatMessages = useCallback(async () => {
    const { data } = await supabase
      .from("stream_chat")
      .select("*")
      .eq("stream_id", stream.id)
      .order("created_at", { ascending: true })
      .limit(100);

    if (data && data.length > 0) {
      const userIds = [...new Set(data.map((m) => m.user_id))];
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("*")
        .in("id", userIds);

      const profilesMap = new Map(
        (profilesData as Profile[])?.map((p) => [p.id, p]) || []
      );

      const enriched = data.map((m) => ({
        ...m,
        profile: profilesMap.get(m.user_id),
      }));

      setChatMessages(enriched as (StreamChatMessage & { profile?: Profile })[]);
    }
  }, [stream.id]);

  const checkFollowStatus = useCallback(async () => {
    if (!user || user.id === stream.user_id) return;

    const { data } = await supabase
      .from("follows")
      .select("id")
      .eq("follower_id", user.id)
      .eq("following_id", stream.user_id)
      .maybeSingle();

    setIsFollowing(!!data);
  }, [user, stream.user_id]);

  useEffect(() => {
    startChatTransition(() => {
      fetchChatMessages();
      checkFollowStatus();
    });

    const channel = supabase
      .channel(`stream:${stream.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "stream_chat",
          filter: `stream_id=eq.${stream.id}`,
        },
        async (payload) => {
          const newMsg = payload.new as StreamChatMessage;

          if (chatMessages.some((m) => m.id === newMsg.id)) return;

          let senderProfile: Profile | undefined;
          if (newMsg.user_id === user?.id && profile) {
            senderProfile = profile;
          } else {
            const { data } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", newMsg.user_id)
              .single();
            senderProfile = data as Profile;
          }

          setChatMessages((prev) => [
            ...prev,
            { ...newMsg, profile: senderProfile },
          ]);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "streams",
          filter: `id=eq.${stream.id}`,
        },
        (payload) => {
          const updated = payload.new as Stream;
          setViewersCount(updated.viewers_count);
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [stream.id, user, profile, fetchChatMessages, checkFollowStatus, chatMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages.length, scrollToBottom]);

  const incrementViewers = useCallback(async () => {
    if (!user) return;
    await supabase
      .from("streams")
      .update({ viewers_count: viewersCount + 1 })
      .eq("id", stream.id);
  }, [user, stream.id, viewersCount]);

  useEffect(() => {
    incrementViewers();
    return () => {
      if (user && user.id !== stream.user_id) {
        supabase
          .from("streams")
          .update({ viewers_count: Math.max(0, viewersCount - 1) })
          .eq("id", stream.id);
      }
    };
  }, []);

  const handleSendChat = async () => {
    if (!chatInput.trim() || !user || sendingChat) return;

    setSendingChat(true);
    const content = chatInput.trim();
    setChatInput("");

    await supabase.from("stream_chat").insert({
      stream_id: stream.id,
      user_id: user.id,
      content,
    });

    setSendingChat(false);
  };

  const handleChatKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
    }
  };

  const handleFollow = async () => {
    if (!user || user.id === stream.user_id) return;

    if (isFollowing) {
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", stream.user_id);
      setIsFollowing(false);
    } else {
      await supabase.from("follows").insert({
        follower_id: user.id,
        following_id: stream.user_id,
      });
      setIsFollowing(true);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/stream/${stream.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShowShareMenu(true);
      setTimeout(() => setShowShareMenu(false), 2000);
    } catch {
      setShowShareMenu(true);
      setTimeout(() => setShowShareMenu(false), 2000);
    }
  };

  const isOwnStream = user?.id === stream.user_id;

  return (
    <div className="h-full flex flex-col lg:flex-row">
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center gap-3 px-4 py-3 shrink-0">
          <button
            onClick={onBack}
            className="p-1 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
          >
            <BackIcon size={22} />
          </button>
          <h2 className="text-sm font-semibold text-black dark:text-white truncate">
            {stream.title}
          </h2>
        </div>

        <div className="relative aspect-video bg-black mx-4 overflow-hidden">
          {stream.thumbnail_url ? (
            <img
              src={stream.thumbnail_url}
              alt={stream.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-neutral-900">
              <div className="text-center">
                <StreamIcon size={64} />
                <p className="text-neutral-400 text-sm mt-3">
                  {stream.profile?.display_name} is live
                </p>
              </div>
            </div>
          )}

          <div className="absolute top-3 left-3 flex items-center gap-2">
            <Badge variant="danger">LIVE</Badge>
            <Badge>
              <EyeIcon size={12} />
              <span className="ml-1">{formatNumber(viewersCount)}</span>
            </Badge>
          </div>

          <div className="absolute bottom-3 right-3 flex items-center gap-2">
            <button
              onClick={() => setVolume(!volume)}
              className="w-9 h-9 bg-black/60 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/80 transition-colors"
            >
              <VolumeIcon size={18} muted={!volume} />
            </button>
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Avatar
              src={stream.profile?.avatar_url || ""}
              name={stream.profile?.display_name || ""}
              size="lg"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-sm text-black dark:text-white truncate">
                  {stream.profile?.display_name || stream.profile?.username}
                </span>
                {stream.profile?.is_verified && (
                  <Badge variant="success" className="text-[10px] px-1 py-0">
                    Verified
                  </Badge>
                )}
              </div>
              <span className="text-xs text-neutral-500">
                {formatNumber(stream.profile?.followers_count || 0)} followers
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!isOwnStream && (
                <Button
                  variant={isFollowing ? "secondary" : "primary"}
                  size="sm"
                  onClick={handleFollow}
                >
                  {isFollowing ? "Following" : "Follow"}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsLiked(!isLiked)}
                className={cn(isLiked && "text-red-500")}
              >
                <HeartIcon size={18} filled={isLiked} />
              </Button>
              <div className="relative">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleShare}
                >
                  <ShareIcon size={18} />
                </Button>
                <AnimatePresence>
                  {showShareMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="absolute top-full right-0 mt-1 bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 text-xs text-black dark:text-white whitespace-nowrap"
                    >
                      Link copied!
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Badge>{stream.category}</Badge>
          </div>
        </div>
      </div>

      <div className="w-full lg:w-80 shrink-0 flex flex-col bg-white dark:bg-black h-64 lg:h-full">
        <div className="px-4 py-3 flex items-center justify-between shrink-0">
          <h3 className="font-semibold text-sm text-black dark:text-white">Live Chat</h3>
          <div className="flex items-center gap-1 text-xs text-neutral-500">
            <UsersIcon size={14} />
            <span>{formatNumber(viewersCount)}</span>
          </div>
        </div>

        <div className="h-px bg-neutral-200 dark:bg-neutral-800 shrink-0" />

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          <AnimatePresence>
            {chatMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.15 }}
                className="flex items-start gap-2 py-1"
              >
                <Avatar
                  src={msg.profile?.avatar_url || ""}
                  name={msg.profile?.display_name || msg.profile?.username || ""}
                  size="xs"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-semibold text-black dark:text-white">
                      {msg.profile?.display_name || msg.profile?.username || "Anonymous"}
                    </span>
                    <span className="text-[10px] text-neutral-400">
                      {new Date(msg.created_at).toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-neutral-700 dark:text-neutral-300 break-words">
                    {msg.content}
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={chatEndRef} />
        </div>

        <div className="shrink-0 px-3 pb-3 pt-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={handleChatKeyDown}
              placeholder={user ? "Send a message..." : "Sign in to chat"}
              disabled={!user}
              className="flex-1 px-3 py-2 bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20 disabled:opacity-50"
            />
            <Button
              onClick={handleSendChat}
              disabled={!chatInput.trim() || !user || sendingChat}
              size="sm"
              className="shrink-0"
            >
              <SendIcon size={16} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
