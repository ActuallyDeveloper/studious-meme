"use client";

import { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useAppStore } from "@/stores/appStore";
import { cn, formatTimeAgo, truncateText } from "@/lib/utils";
import { Button, Avatar, Input, Badge, EmptyState, Skeleton, ScrollArea } from "@/components/ui/Elements";
import { MessagesIcon, PlusIcon, ExploreIcon, UsersIcon, CheckIcon } from "@/components/ui/Icons";
import { ChatView } from "./ChatView";
import { NewChatModal } from "./NewChatModal";
import type { Chat, Profile, Message } from "@/types";

interface ChatWithDetails extends Chat {
  participants: Profile[];
  unread_count: number;
}

export function MessagesView() {
  const { user, profile } = useAuth();
  const { chats, setChats, activeChat, setActiveChat, setMessages } = useAppStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [, startChatsTransition] = useTransition();

  const fetchChats = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    const { data: participantRows } = await supabase
      .from("chat_participants")
      .select("chat_id")
      .eq("user_id", user.id);

    if (!participantRows || participantRows.length === 0) {
      setChats([]);
      setLoading(false);
      return;
    }

    const chatIds = participantRows.map((r) => r.chat_id);

    const { data: chatRows } = await supabase
      .from("chats")
      .select("*")
      .in("id", chatIds)
      .order("last_message_at", { ascending: false });

    if (!chatRows) {
      setLoading(false);
      return;
    }

    const enrichedChats: ChatWithDetails[] = await Promise.all(
      chatRows.map(async (chat) => {
        const { data: participantData } = await supabase
          .from("chat_participants")
          .select("user_id")
          .eq("chat_id", chat.id);

        const participantIds = participantData?.map((p) => p.user_id) || [];

        const { data: profilesData } = await supabase
          .from("profiles")
          .select("*")
          .in("id", participantIds);

        const participants: Profile[] = (profilesData as Profile[]) || [];

        const { count } = await supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .eq("chat_id", chat.id)
          .eq("is_read", false)
          .neq("sender_id", user.id);

        return {
          ...chat,
          participants,
          unread_count: count || 0,
        } as ChatWithDetails;
      })
    );

    setChats(enrichedChats);
    setLoading(false);
  }, [user, setChats]);

  useEffect(() => {
    startChatsTransition(() => fetchChats());
  }, [fetchChats]);

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel("messages-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const newMessage = payload.new as Message;
          setMessages(newMessage.chat_id, [
            ...(useAppStore.getState().messages[newMessage.chat_id] || []),
            newMessage,
          ]);
          fetchChats();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "chats",
        },
        () => {
          fetchChats();
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, fetchChats, setMessages]);

  const getChatDisplayName = (chat: ChatWithDetails): string => {
    if (chat.is_group) return chat.name;
    const other = chat.participants?.find((p) => p.id !== user?.id);
    return other?.display_name || other?.username || "Unknown";
  };

  const getChatAvatar = (chat: ChatWithDetails): string => {
    if (chat.is_group) return chat.avatar_url;
    const other = chat.participants?.find((p) => p.id !== user?.id);
    return other?.avatar_url || "";
  };

  const isOnline = (_chat: ChatWithDetails): boolean => {
    return false;
  };

  const filteredChats = (chats as ChatWithDetails[]).filter((chat) => {
    if (!searchQuery) return true;
    const name = getChatDisplayName(chat).toLowerCase();
    return name.includes(searchQuery.toLowerCase());
  });

  const handleSelectChat = async (chat: ChatWithDetails) => {
    setActiveChat(chat);

    const { data: msgData } = await supabase
      .from("messages")
      .select("*")
      .eq("chat_id", chat.id)
      .order("created_at", { ascending: true });

    if (msgData) {
      setMessages(chat.id, msgData as Message[]);
    }

    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("chat_id", chat.id)
      .neq("sender_id", user!.id);
  };

  return (
    <div className="flex h-full">
      <div className={cn(
        "w-full md:w-80 lg:w-96 shrink-0 h-full flex flex-col bg-white dark:bg-black",
        activeChat && "hidden md:flex"
      )}>
        <div className="px-4 pt-5 pb-3">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-black dark:text-white">Messages</h1>
            <Button variant="ghost" size="sm" onClick={() => setShowNewChat(true)}>
              <PlusIcon size={20} />
            </Button>
          </div>
          <div className="relative">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
              <ExploreIcon size={16} />
            </div>
            <input
              type="text"
              placeholder="Search messages"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
            />
          </div>
        </div>

        <ScrollArea className="flex-1">
          {loading ? (
            <div className="px-4 space-y-3 py-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <Skeleton className="w-12 h-12 rounded-full shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredChats.length === 0 ? (
            <EmptyState
              icon={<MessagesIcon size={48} />}
              title="No messages yet"
              description="Start a conversation with someone"
              action={
                <Button onClick={() => setShowNewChat(true)}>
                  <PlusIcon size={16} />
                  <span className="ml-2">New Chat</span>
                </Button>
              }
            />
          ) : (
            <div className="py-1">
              <AnimatePresence>
                {filteredChats.map((chat: ChatWithDetails, index: number) => (
                  <motion.button
                    key={chat.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: index * 0.03 }}
                    onClick={() => handleSelectChat(chat)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 transition-colors text-left",
                      activeChat?.id === chat.id
                        ? "bg-neutral-100 dark:bg-neutral-900"
                        : "hover:bg-neutral-50 dark:hover:bg-neutral-900/50"
                    )}
                  >
                    <div className="relative shrink-0">
                      <Avatar
                        src={getChatAvatar(chat)}
                        name={getChatDisplayName(chat)}
                        size="lg"
                      />
                      {chat.is_group ? (
                        <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-neutral-500 dark:bg-neutral-400 rounded-full flex items-center justify-center">
                          <UsersIcon size={10} />
                        </div>
                      ) : isOnline(chat) ? (
                        <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 dark:bg-green-400 rounded-full" />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-black dark:text-white truncate">
                          {getChatDisplayName(chat)}
                        </span>
                        {chat.last_message_at && (
                          <span className="text-xs text-neutral-500 shrink-0 ml-2">
                            {formatTimeAgo(chat.last_message_at)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-0.5">
                        <p className="text-sm text-neutral-500 truncate">
                          {truncateText(chat.last_message || "No messages yet", 40)}
                        </p>
                        {chat.unread_count > 0 && (
                          <Badge variant="default" className="ml-2 shrink-0">
                            {chat.unread_count}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          )}
        </ScrollArea>
      </div>

      <div className={cn(
        "flex-1 h-full",
        !activeChat && "hidden md:flex"
      )}>
        {activeChat ? (
          <ChatView
            chat={activeChat as ChatWithDetails}
            onBack={() => setActiveChat(null)}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-neutral-50 dark:bg-neutral-950">
            <EmptyState
              icon={<MessagesIcon size={48} />}
              title="Select a conversation"
              description="Choose a chat from the list or start a new one"
            />
          </div>
        )}
      </div>

      <NewChatModal
        isOpen={showNewChat}
        onClose={() => setShowNewChat(false)}
        onChatCreated={(chat) => {
          setShowNewChat(false);
          fetchChats();
          handleSelectChat(chat as ChatWithDetails);
        }}
      />
    </div>
  );
}
