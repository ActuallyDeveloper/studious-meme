"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useAppStore } from "@/stores/appStore";
import { cn, formatTimeAgo, truncateText } from "@/lib/utils";
import { Button, Avatar, Badge, Skeleton } from "@/components/ui/Elements";
import {
  BackIcon,
  SendIcon,
  ImageIcon,
  MoreIcon,
  CheckIcon,
  CloseIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import type { Chat, Message, Profile } from "@/types";

interface ChatViewProps {
  chat: Chat & { participants: Profile[]; unread_count: number };
  onBack: () => void;
}

interface MessageGroup {
  date: string;
  label: string;
  messages: (Message & { profile?: Profile })[];
}

function getDateLabel(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const msgDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (msgDate.getTime() === today.getTime()) return "Today";
  if (msgDate.getTime() === yesterday.getTime()) return "Yesterday";
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function formatMessageTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function getStatusIcon(status: string) {
  switch (status) {
    case "sent":
      return <CheckIcon size={14} />;
    case "delivered":
      return (
        <div className="flex -space-x-1">
          <CheckIcon size={14} />
          <CheckIcon size={14} />
        </div>
      );
    case "read":
      return (
        <div className="flex -space-x-1 text-blue-500 dark:text-blue-400">
          <CheckIcon size={14} />
          <CheckIcon size={14} />
        </div>
      );
    default:
      return <CheckIcon size={14} />;
  }
}

export function ChatView({ chat, onBack }: ChatViewProps) {
  const { user, profile } = useAuth();
  const { messages, addMessage, setMessages } = useAppStore();
  const [inputValue, setInputValue] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chatMessages = (messages[chat.id] || []) as (Message & { profile?: Profile })[];

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages.length, scrollToBottom]);

  useEffect(() => {
    if (!user) return;

    const channel = supabase.channel(`chat:${chat.id}`, {
      config: { presence: { key: user.id } },
    });

    channel
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `chat_id=eq.${chat.id}`,
        },
        async (payload) => {
          const newMsg = payload.new as Message;
          const existingMessages = useAppStore.getState().messages[chat.id] || [];
          if (existingMessages.some((m: Message) => m.id === newMsg.id)) return;

          const { data: senderProfile } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", newMsg.sender_id)
            .single();

          addMessage(chat.id, { ...newMsg, profile: senderProfile as Profile });

          if (newMsg.sender_id !== user.id) {
            await supabase
              .from("messages")
              .update({ is_read: true })
              .eq("id", newMsg.id);
          }
        }
      )
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const typing = Object.entries(state)
          .filter(([userId, presences]) => {
            if (userId === user.id) return false;
            const p = presences[0] as { typing?: boolean };
            return p?.typing;
          })
          .map(([userId]) => userId);
        setTypingUsers(typing);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ typing: false });
        }
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chat.id, user, addMessage]);

  const handleTyping = useCallback(() => {
    if (!channelRef.current) return;

    channelRef.current.track({ typing: true });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      channelRef.current?.track({ typing: false });
    }, 2000);
  }, []);

  const handleSend = async () => {
    if (!inputValue.trim() || !user || sending) return;

    setSending(true);
    const content = inputValue.trim();
    setInputValue("");
    setReplyTo(null);

    if (channelRef.current) {
      channelRef.current.track({ typing: false });
    }

    const { data, error } = await supabase
      .from("messages")
      .insert({
        chat_id: chat.id,
        sender_id: user.id,
        content,
        message_type: "text",
        is_read: false,
        reply_to: replyTo?.id || null,
      })
      .select()
      .single();

    if (data && !error) {
      await supabase
        .from("chats")
        .update({
          last_message: content,
          last_message_at: new Date().toISOString(),
        })
        .eq("id", chat.id);
    }

    setSending(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsUploading(true);
    const fileExt = file.name.split(".").pop();
    const fileName = `${chat.id}/${Date.now()}.${fileExt}`;

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("chat-media")
      .upload(fileName, file);

    if (uploadError) {
      setIsUploading(false);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("chat-media").getPublicUrl(fileName);

    const messageType = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
      ? "video"
      : "file";

    await supabase.from("messages").insert({
      chat_id: chat.id,
      sender_id: user.id,
      content: file.name,
      media_url: publicUrl,
      message_type: messageType,
      is_read: false,
      reply_to: null,
    });

    await supabase
      .from("chats")
      .update({
        last_message: messageType === "image" ? "Sent a photo" : `Sent a ${messageType}`,
        last_message_at: new Date().toISOString(),
      })
      .eq("id", chat.id);

    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const groupMessagesByDate = (): MessageGroup[] => {
    const groups: MessageGroup[] = [];
    let currentGroup: MessageGroup | null = null;

    chatMessages.forEach((msg) => {
      const dateLabel = getDateLabel(msg.created_at);
      const dateKey = new Date(msg.created_at).toDateString();

      if (!currentGroup || currentGroup.date !== dateKey) {
        currentGroup = { date: dateKey, label: dateLabel, messages: [] };
        groups.push(currentGroup);
      }
      currentGroup.messages.push(msg);
    });

    return groups;
  };

  const getSenderProfile = (senderId: string): Profile | undefined => {
    return chat.participants?.find((p) => p.id === senderId);
  };

  const getChatDisplayName = (): string => {
    if (chat.is_group) return chat.name;
    const other = chat.participants?.find((p) => p.id !== user?.id);
    return other?.display_name || other?.username || "Unknown";
  };

  const getChatAvatarUrl = (): string => {
    if (chat.is_group) return chat.avatar_url;
    const other = chat.participants?.find((p) => p.id !== user?.id);
    return other?.avatar_url || "";
  };

  const getTypingText = (): string | null => {
    if (typingUsers.length === 0) return null;
    const names = typingUsers
      .map((id) => {
        const p = chat.participants?.find((pp) => pp.id === id);
        return p?.display_name || p?.username || "Someone";
      })
      .slice(0, 2);
    if (names.length === 1) return `${names[0]} is typing...`;
    return `${names.join(", ")} are typing...`;
  };

  const messageGroups = groupMessagesByDate();
  const typingText = getTypingText();

  return (
    <div className="flex flex-col h-full bg-white dark:bg-black w-full">
      <div className="flex items-center gap-3 px-4 py-3 shrink-0 bg-white dark:bg-black">
        <button
          onClick={onBack}
          className="md:hidden p-1 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
        >
          <BackIcon size={22} />
        </button>
        <div className="relative">
          <Avatar
            src={getChatAvatarUrl()}
            name={getChatDisplayName()}
            size="md"
          />
          {chat.is_group ? (
            <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-neutral-500 dark:bg-neutral-400 rounded-full flex items-center justify-center">
              <UsersIcon size={10} />
            </div>
          ) : (
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 dark:bg-green-400 rounded-full" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-sm text-black dark:text-white truncate">
            {getChatDisplayName()}
          </h2>
          <p className="text-xs text-neutral-500">
            {chat.is_group
              ? `${chat.participants?.length || 0} members`
              : "Online"}
          </p>
        </div>
        <Button variant="ghost" size="sm">
          <MoreIcon size={20} />
        </Button>
      </div>

      <div className="h-px bg-neutral-200 dark:bg-neutral-800" />

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {messageGroups.map((group) => (
          <div key={group.date}>
            <div className="flex items-center justify-center py-3">
              <span className="text-xs text-neutral-500 bg-neutral-100 dark:bg-neutral-900 px-3 py-1">
                {group.label}
              </span>
            </div>
            <AnimatePresence>
              {group.messages.map((msg, idx) => {
                const isOwn = msg.sender_id === user?.id;
                const sender = getSenderProfile(msg.sender_id);
                const showAvatar =
                  !isOwn &&
                  (idx === 0 ||
                    group.messages[idx - 1]?.sender_id !== msg.sender_id);
                const replyMessage = msg.reply_to
                  ? chatMessages.find((m) => m.id === msg.reply_to)
                  : null;
                const replySender = replyMessage
                  ? getSenderProfile(replyMessage.sender_id)
                  : null;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className={cn(
                      "flex gap-2 mb-1",
                      isOwn ? "justify-end" : "justify-start"
                    )}
                  >
                    {!isOwn && (
                      <div className="w-8 shrink-0">
                        {showAvatar && (
                          <Avatar
                            src={sender?.avatar_url || ""}
                            name={sender?.display_name || sender?.username || ""}
                            size="xs"
                          />
                        )}
                      </div>
                    )}
                    <div
                      className={cn(
                        "max-w-[70%] group relative",
                        isOwn ? "items-end" : "items-start"
                      )}
                    >
                      {!isOwn && showAvatar && (
                        <span className="text-xs text-neutral-500 mb-1 block ml-1">
                          {sender?.display_name || sender?.username}
                        </span>
                      )}

                      {replyMessage && (
                        <div
                          className={cn(
                            "mb-1 px-3 py-1.5 text-xs rounded-t-lg",
                            isOwn
                              ? "bg-black/10 dark:bg-white/10 text-neutral-600 dark:text-neutral-400"
                              : "bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400"
                          )}
                        >
                          <span className="font-medium">
                            {replySender?.display_name || "Unknown"}
                          </span>
                          <p className="truncate">
                            {truncateText(replyMessage.content, 60)}
                          </p>
                        </div>
                      )}

                      <div
                        className={cn(
                          "relative px-3.5 py-2 text-sm",
                          isOwn
                            ? "bg-black dark:bg-white text-white dark:text-black rounded-2xl rounded-br-md"
                            : "bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white rounded-2xl rounded-bl-md",
                          replyMessage && (isOwn ? "rounded-tl-lg" : "rounded-tl-lg")
                        )}
                      >
                        {msg.message_type === "image" && msg.media_url && (
                          <img
                            src={msg.media_url}
                            alt="Shared image"
                            className="rounded-lg max-w-full mb-1 max-h-60 object-cover"
                          />
                        )}
                        {msg.message_type === "video" && msg.media_url && (
                          <video
                            src={msg.media_url}
                            controls
                            className="rounded-lg max-w-full mb-1 max-h-60"
                          />
                        )}
                        {msg.message_type === "file" && msg.media_url && (
                          <a
                            href={msg.media_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-blue-500 dark:text-blue-400 underline mb-1"
                          >
                            {msg.content}
                          </a>
                        )}
                        {msg.content && msg.message_type !== "file" && (
                          <p className="whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                        )}
                        <div
                          className={cn(
                            "flex items-center gap-1 mt-1",
                            isOwn ? "justify-end" : "justify-start"
                          )}
                        >
                          <span
                            className={cn(
                              "text-[10px]",
                              isOwn
                                ? "text-white/60 dark:text-black/60"
                                : "text-neutral-400"
                            )}
                          >
                            {formatMessageTime(msg.created_at)}
                          </span>
                          {isOwn && (
                            <span className="text-white/60 dark:text-black/60">
                              {getStatusIcon(msg.is_read ? "read" : "sent")}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => setReplyTo(msg)}
                        className="absolute -top-2 opacity-0 group-hover:opacity-100 transition-opacity right-0 text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 bg-white dark:bg-neutral-900 px-2 py-0.5 shadow-sm"
                      >
                        Reply
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        ))}

        {typingText && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 px-2 py-1"
          >
            <div className="flex gap-1">
              <motion.div
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                className="w-1.5 h-1.5 bg-neutral-400 rounded-full"
              />
              <motion.div
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: 0.15 }}
                className="w-1.5 h-1.5 bg-neutral-400 rounded-full"
              />
              <motion.div
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: 0.3 }}
                className="w-1.5 h-1.5 bg-neutral-400 rounded-full"
              />
            </div>
            <span className="text-xs text-neutral-500">{typingText}</span>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="shrink-0 px-4 pb-4 pt-2">
        <AnimatePresence>
          {replyTo && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-2 mb-2 px-3 py-2 bg-neutral-100 dark:bg-neutral-900"
            >
              <div className="w-0.5 h-8 bg-black dark:bg-white shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-black dark:text-white">
                  {replyTo.sender_id === user?.id
                    ? "You"
                    : getSenderProfile(replyTo.sender_id)?.display_name ||
                      "Unknown"}
                </p>
                <p className="text-xs text-neutral-500 truncate">
                  {truncateText(replyTo.content, 60)}
                </p>
              </div>
              <button
                onClick={() => setReplyTo(null)}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300"
              >
                <CloseIcon size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="shrink-0 mb-0.5"
          >
            {isUploading ? (
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
            ) : (
              <ImageIcon size={20} />
            )}
          </Button>
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                handleTyping();
              }}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              rows={1}
              className="w-full resize-none bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white placeholder-neutral-500 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20 max-h-32 overflow-y-auto"
              style={{
                minHeight: "42px",
                height: "auto",
              }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "auto";
                target.style.height = Math.min(target.scrollHeight, 128) + "px";
              }}
            />
          </div>
          <Button
            onClick={handleSend}
            disabled={!inputValue.trim() || sending}
            loading={sending}
            size="sm"
            className="shrink-0 mb-0.5"
          >
            <SendIcon size={18} />
          </Button>
        </div>
      </div>
    </div>
  );
}
