"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Button, Avatar, Input, Modal, Badge, Skeleton } from "@/components/ui/Elements";
import { ExploreIcon, CloseIcon, UsersIcon, CheckIcon } from "@/components/ui/Icons";
import type { Profile, Chat } from "@/types";

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChatCreated: (chat: Chat) => void;
}

export function NewChatModal({ isOpen, onClose, onChatCreated }: NewChatModalProps) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [users, setUsers] = useState<Profile[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<Profile[]>([]);
  const [groupName, setGroupName] = useState("");
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, startSearchTransition] = useTransition();

  useEffect(() => {
    if (!searchQuery.trim() || !user) {
      startSearchTransition(() => {
        setUsers([]);
        setSearching(false);
      });
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearching(true);
      supabase
        .from("profiles")
        .select("*")
        .neq("id", user.id)
        .or(`username.ilike.%${searchQuery}%,display_name.ilike.%${searchQuery}%`)
        .limit(20)
        .then(({ data }) => {
          setUsers((data as Profile[]) || []);
          setSearching(false);
        });
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery, user]);

  const toggleUser = (profile: Profile) => {
    setSelectedUsers((prev) => {
      const exists = prev.find((u) => u.id === profile.id);
      if (exists) return prev.filter((u) => u.id !== profile.id);
      return [...prev, profile];
    });
  };

  const removeSelected = (profileId: string) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== profileId));
  };

  const handleCreate = async () => {
    if (selectedUsers.length === 0 || !user || creating) return;

    setCreating(true);
    const isGroup = selectedUsers.length > 1;
    const allParticipantIds = [user.id, ...selectedUsers.map((u) => u.id)];

    if (!isGroup) {
      const { data: existingParticipants } = await supabase
        .from("chat_participants")
        .select("chat_id")
        .eq("user_id", user.id);

      if (existingParticipants) {
        for (const ep of existingParticipants) {
          const { data: otherParticipants } = await supabase
            .from("chat_participants")
            .select("user_id")
            .eq("chat_id", ep.chat_id)
            .neq("user_id", user.id);

          const { data: chatData } = await supabase
            .from("chats")
            .select("is_group")
            .eq("id", ep.chat_id)
            .single();

          if (
            !chatData?.is_group &&
            otherParticipants?.length === 1 &&
            otherParticipants[0].user_id === selectedUsers[0].id
          ) {
            const { data: fullChat } = await supabase
              .from("chats")
              .select("*")
              .eq("id", ep.chat_id)
              .single();

            if (fullChat) {
              const { data: participantData } = await supabase
                .from("chat_participants")
                .select("user_id")
                .eq("chat_id", fullChat.id);

              const participantIds = participantData?.map((p) => p.user_id) || [];
              const { data: profilesData } = await supabase
                .from("profiles")
                .select("*")
                .in("id", participantIds);

              setCreating(false);
              onChatCreated({
                ...fullChat,
                participants: (profilesData as Profile[]) || [],
                unread_count: 0,
              } as Chat);
              return;
            }
          }
        }
      }
    }

    const displayName = isGroup
      ? groupName.trim() || selectedUsers.map((u) => u.display_name).join(", ")
      : selectedUsers[0].display_name;

    const avatarUrl = isGroup ? "" : selectedUsers[0].avatar_url;

    const { data: newChat, error } = await supabase
      .from("chats")
      .insert({
        is_group: isGroup,
        name: displayName,
        avatar_url: avatarUrl,
        last_message: "",
        last_message_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error || !newChat) {
      setCreating(false);
      return;
    }

    const participantRows = allParticipantIds.map((userId) => ({
      chat_id: newChat.id,
      user_id: userId,
    }));

    await supabase.from("chat_participants").insert(participantRows);

    const { data: profilesData } = await supabase
      .from("profiles")
      .select("*")
      .in("id", allParticipantIds);

    setCreating(false);
    resetState();
    onChatCreated({
      ...newChat,
      participants: (profilesData as Profile[]) || [],
      unread_count: 0,
    } as Chat);
  };

  const resetState = () => {
    setSearchQuery("");
    setUsers([]);
    setSelectedUsers([]);
    setGroupName("");
  };

  const isGroup = selectedUsers.length > 1;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        resetState();
        onClose();
      }}
      title="New Message"
      size="md"
    >
      <div className="p-4">
        {selectedUsers.length > 0 && (
          <div className="mb-3">
            <div className="flex flex-wrap gap-2 mb-3">
              <AnimatePresence>
                {selectedUsers.map((u) => (
                  <motion.div
                    key={u.id}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="flex items-center gap-1.5 bg-neutral-100 dark:bg-neutral-800 px-2.5 py-1"
                  >
                    <Avatar src={u.avatar_url} name={u.display_name} size="xs" />
                    <span className="text-sm text-black dark:text-white">
                      {u.display_name}
                    </span>
                    <button
                      onClick={() => removeSelected(u.id)}
                      className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 ml-0.5"
                    >
                      <CloseIcon size={14} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        {isGroup && (
          <div className="mb-3">
            <input
              type="text"
              placeholder="Group name (optional)"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full px-4 py-2.5 bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
            />
          </div>
        )}

        <div className="relative mb-3">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
            <ExploreIcon size={16} />
          </div>
          <input
            type="text"
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
            autoFocus
          />
        </div>

        <div className="max-h-64 overflow-y-auto space-y-0.5">
          {searching ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : users.length === 0 && searchQuery ? (
            <div className="py-8 text-center text-sm text-neutral-500">
              No users found
            </div>
          ) : searchQuery === "" ? (
            <div className="py-8 text-center text-sm text-neutral-500">
              Search for users to start a conversation
            </div>
          ) : (
            users.map((u) => {
              const isSelected = selectedUsers.some((s) => s.id === u.id);
              return (
                <button
                  key={u.id}
                  onClick={() => toggleUser(u)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 transition-colors text-left",
                    isSelected
                      ? "bg-neutral-100 dark:bg-neutral-800"
                      : "hover:bg-neutral-50 dark:hover:bg-neutral-900"
                  )}
                >
                  <Avatar src={u.avatar_url} name={u.display_name} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-black dark:text-white truncate">
                        {u.display_name}
                      </span>
                      {u.is_verified && (
                        <Badge variant="success" className="shrink-0">
                          Verified
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-neutral-500">@{u.username}</span>
                  </div>
                  {isSelected && (
                    <div className="w-5 h-5 bg-black dark:bg-white rounded-full flex items-center justify-center shrink-0">
                      <CheckIcon size={12} />
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div className="text-xs text-neutral-500">
            {selectedUsers.length > 0 && (
              <span>
                {selectedUsers.length} user{selectedUsers.length > 1 ? "s" : ""} selected
                {isGroup && " (group chat)"}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                resetState();
                onClose();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={selectedUsers.length === 0}
              loading={creating}
            >
              {isGroup ? (
                <>
                  <UsersIcon size={16} />
                  <span className="ml-2">Create Group</span>
                </>
              ) : (
                "Start Chat"
              )}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
