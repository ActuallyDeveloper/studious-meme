"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button, Card, Avatar, EmptyState, Badge } from "@/components/ui/Elements";
import {
  NotificationsIcon,
  HeartIcon,
  CommentIcon,
  RepostIcon,
  AtSignIcon,
  QAIcon,
  StreamIcon,
  MessagesIcon,
  CheckIcon,
} from "@/components/ui/Icons";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/stores/appStore";
import { cn, formatTimeAgo } from "@/lib/utils";
import type { Notification } from "@/types";

type NotificationFilter = "all" | "like" | "comment" | "follow" | "mention" | "repost" | "message" | "qa" | "stream";

function getNotificationIcon(type: string) {
  switch (type) {
    case "like":
      return <HeartIcon size={18} filled />;
    case "comment":
      return <CommentIcon size={18} />;
    case "follow":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <line x1="20" y1="8" x2="20" y2="14" />
          <line x1="23" y1="11" x2="17" y2="11" />
        </svg>
      );
    case "mention":
      return <AtSignIcon size={18} />;
    case "repost":
      return <RepostIcon size={18} />;
    case "message":
      return <MessagesIcon size={18} />;
    case "qa":
      return <QAIcon size={18} />;
    case "stream":
      return <StreamIcon size={18} />;
    default:
      return <NotificationsIcon size={18} />;
  }
}

function getNotificationColor(type: string) {
  switch (type) {
    case "like":
      return "text-red-500";
    case "comment":
      return "text-blue-500";
    case "follow":
      return "text-green-500";
    case "mention":
      return "text-purple-500";
    case "repost":
      return "text-green-500";
    case "message":
      return "text-blue-500";
    case "qa":
      return "text-yellow-500";
    case "stream":
      return "text-red-500";
    default:
      return "text-neutral-500";
  }
}

function getNotificationActionText(type: string): string {
  switch (type) {
    case "like":
      return "liked your post";
    case "comment":
      return "commented on your post";
    case "follow":
      return "started following you";
    case "mention":
      return "mentioned you";
    case "repost":
      return "reposted your post";
    case "message":
      return "sent you a message";
    case "qa":
      return "asked you a question";
    case "stream":
      return "started streaming";
    default:
      return "";
  }
}

export default function NotificationsView() {
  const { user } = useAuth();
  const {
    notifications,
    setNotifications,
    markNotificationRead,
    unreadNotificationsCount,
  } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [actorProfiles, setActorProfiles] = useState<
    Record<string, { display_name: string; username: string; avatar_url: string }>
  >({});

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;

      const notifs = (data as Notification[]) || [];
      setNotifications(notifs);

      const actorIds = [...new Set(notifs.map((n) => n.actor_id).filter(Boolean))];

      if (actorIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", actorIds);

        if (profiles) {
          const map = Object.fromEntries(profiles.map((p) => [p.id, p]));
          setActorProfiles(map);
        }
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  }, [user, setNotifications]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        async (payload) => {
          const newNotif = payload.new as Notification;

          const { notifications: current } = useAppStore.getState();

          if (!current.find((n) => n.id === newNotif.id)) {
            useAppStore.getState().addNotification(newNotif);

            if (newNotif.actor_id && !actorProfiles[newNotif.actor_id]) {
              const { data } = await supabase
                .from("profiles")
                .select("id, display_name, username, avatar_url")
                .eq("id", newNotif.actor_id)
                .single();

              if (data) {
                setActorProfiles((prev) => ({
                  ...prev,
                  [newNotif.actor_id]: data,
                }));
              }
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, actorProfiles]);

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notificationId);

      markNotificationRead(notificationId);
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!user) return;

    try {
      const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);

      if (unreadIds.length === 0) return;

      await supabase
        .from("notifications")
        .update({ is_read: true })
        .in("id", unreadIds);

      useAppStore.setState((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
        unreadNotificationsCount: 0,
      }));
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      handleMarkAsRead(notification.id);
    }
  };

  const filterTabs: { id: NotificationFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "like", label: "Likes" },
    { id: "comment", label: "Comments" },
    { id: "follow", label: "Follows" },
    { id: "mention", label: "Mentions" },
    { id: "repost", label: "Reposts" },
  ];

  const filteredNotifications =
    filter === "all"
      ? notifications
      : notifications.filter((n) => n.type === filter);

  const groupedNotifications = filteredNotifications.reduce(
    (groups, notification) => {
      const today = new Date();
      const notifDate = new Date(notification.created_at);
      const diffDays = Math.floor(
        (today.getTime() - notifDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      let group: string;
      if (diffDays === 0) group = "Today";
      else if (diffDays === 1) group = "Yesterday";
      else if (diffDays < 7) group = "This Week";
      else group = "Earlier";

      if (!groups[group]) groups[group] = [];
      groups[group].push(notification);
      return groups;
    },
    {} as Record<string, Notification[]>
  );

  const groupOrder = ["Today", "Yesterday", "This Week", "Earlier"];

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <NotificationsIcon size={20} />
          <h1 className="text-lg font-semibold text-black dark:text-white">Notifications</h1>
          {unreadNotificationsCount > 0 && (
            <Badge variant="danger">{unreadNotificationsCount} new</Badge>
          )}
        </div>
        {unreadNotificationsCount > 0 && (
          <Button variant="ghost" size="sm" onClick={handleMarkAllAsRead} className="gap-1.5">
            <CheckIcon size={14} />
            Mark all read
          </Button>
        )}
      </div>

      <div className="flex items-center gap-1 px-4 py-2 overflow-x-auto no-scrollbar">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={cn(
              "px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
              filter === tab.id
                ? "bg-black dark:bg-white text-white dark:text-black font-medium"
                : "text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div>
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-start gap-3 px-4 py-3 animate-pulse">
              <div className="w-10 h-10 rounded-full bg-neutral-200 dark:bg-neutral-800 flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 bg-neutral-200 dark:bg-neutral-800 rounded" />
                <div className="h-3 w-1/4 bg-neutral-200 dark:bg-neutral-800 rounded" />
              </div>
            </div>
          ))
        ) : filteredNotifications.length === 0 ? (
          <EmptyState
            icon={<NotificationsIcon size={40} />}
            title="No notifications"
            description={
              filter === "all"
                ? "You're all caught up! New notifications will appear here."
                : `No ${filter} notifications yet.`
            }
          />
        ) : (
          groupOrder.map((group) => {
            const groupNotifs = groupedNotifications[group];
            if (!groupNotifs || groupNotifs.length === 0) return null;

            return (
              <div key={group}>
                <div className="px-4 py-2 bg-neutral-50 dark:bg-neutral-900">
                  <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    {group}
                  </span>
                </div>

                <AnimatePresence>
                  {groupNotifs.map((notification, index) => {
                    const actor = actorProfiles[notification.actor_id];
                    const iconColor = getNotificationColor(notification.type);

                    return (
                      <motion.div
                        key={notification.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ delay: index * 0.03 }}
                      >
                        <button
                          onClick={() => handleNotificationClick(notification)}
                          className={cn(
                            "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-900",
                            !notification.is_read && "bg-blue-50/50 dark:bg-blue-950/20"
                          )}
                        >
                          <div className="relative flex-shrink-0">
                            {actor ? (
                              <Avatar
                                src={actor.avatar_url}
                                name={actor.display_name}
                                size="md"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-neutral-200 dark:bg-neutral-800" />
                            )}
                            <div
                              className={cn(
                                "absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-black flex items-center justify-center",
                                iconColor
                              )}
                            >
                              {getNotificationIcon(notification.type)}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-neutral-900 dark:text-neutral-100">
                              {actor ? (
                                <span className="font-semibold">{actor.display_name}</span>
                              ) : (
                                <span className="font-semibold">Someone</span>
                              )}{" "}
                              <span className="text-neutral-600 dark:text-neutral-400">
                                {getNotificationActionText(notification.type)}
                              </span>
                            </p>

                            {notification.content && (
                              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                                {notification.content}
                              </p>
                            )}

                            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">
                              {formatTimeAgo(notification.created_at)}
                            </p>
                          </div>

                          {!notification.is_read && (
                            <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 mt-2" />
                          )}
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
