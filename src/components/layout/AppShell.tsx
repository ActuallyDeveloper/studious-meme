"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/appStore";
import { useAuth } from "@/contexts/AuthContext";
import { ExoticLogo, ExoticIcon } from "@/components/ui/ExoticLogo";
import { Avatar, Button, Badge, Tooltip } from "@/components/ui/Elements";
import {
  HomeIcon,
  ExploreIcon,
  StoriesIcon,
  ReelsIcon,
  MessagesIcon,
  StreamIcon,
  QAIcon,
  AIIcon,
  NotificationsIcon,
  ProfileIcon,
  SettingsIcon,
  SunIcon,
  MoonIcon,
  PlusIcon,
  MenuIcon,
  CloseIcon,
} from "@/components/ui/Icons";
import { cn } from "@/lib/utils";

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

const mainNavItems: NavItem[] = [
  { id: "feed", label: "Home", icon: <HomeIcon size={22} /> },
  { id: "explore", label: "Explore", icon: <ExploreIcon size={22} /> },
  { id: "stories", label: "Stories", icon: <StoriesIcon size={22} /> },
  { id: "reels", label: "Reels", icon: <ReelsIcon size={22} /> },
  { id: "messages", label: "Messages", icon: <MessagesIcon size={22} /> },
  { id: "streaming", label: "Streaming", icon: <StreamIcon size={22} /> },
  { id: "qa", label: "Q&A", icon: <QAIcon size={22} /> },
  { id: "ai", label: "AI", icon: <AIIcon size={22} /> },
];

const bottomNavItems: NavItem[] = [
  { id: "notifications", label: "Notifications", icon: <NotificationsIcon size={22} /> },
  { id: "profile", label: "Profile", icon: <ProfileIcon size={22} /> },
  { id: "settings", label: "Settings", icon: <SettingsIcon size={22} /> },
];

const mobileNavIds = ["feed", "explore", "reels", "messages", "profile"];

interface AppShellProps {
  children: React.ReactNode;
  onCreatePost?: () => void;
}

export function AppShell({ children, onCreatePost }: AppShellProps) {
  const { activeView, setActiveView, sidebarOpen, setSidebarOpen, theme, toggleTheme, unreadNotificationsCount } =
    useAppStore();
  const { profile } = useAuth();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) {
        setSidebarOpen(false);
      }
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [setSidebarOpen]);

  const allNavItems = [...mainNavItems, ...bottomNavItems];
  const mobileNavItems = mobileNavIds.map((id) => {
    const item = allNavItems.find((n) => n.id === id);
    return item!;
  });

  const handleNavClick = (viewId: string) => {
    setActiveView(viewId);
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  return (
    <div className="flex h-screen bg-white dark:bg-black text-black dark:text-white overflow-hidden">
      {/* Desktop Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarOpen ? 240 : 72 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="hidden md:flex flex-col h-full shrink-0 relative"
      >
        <div className="flex flex-col h-full py-4 px-3">
          {/* Logo */}
          <div className="flex items-center justify-between mb-6 px-1">
            <AnimatePresence mode="wait">
              {sidebarOpen ? (
                <motion.div
                  key="logo-full"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <ExoticLogo size={28} animated={false} />
                </motion.div>
              ) : (
                <motion.div
                  key="logo-icon"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="mx-auto"
                >
                  <ExoticIcon size={28} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Main Navigation */}
          <nav className="flex-1 flex flex-col gap-1">
            {mainNavItems.map((item) => (
              <SidebarNavItem
                key={item.id}
                item={item}
                isActive={activeView === item.id}
                collapsed={!sidebarOpen}
                onClick={() => handleNavClick(item.id)}
              />
            ))}
          </nav>

          {/* Divider */}
          <div className="my-3 h-px bg-neutral-200 dark:bg-neutral-800 mx-1" />

          {/* Bottom Navigation */}
          <div className="flex flex-col gap-1">
            {bottomNavItems.map((item) => (
              <SidebarNavItem
                key={item.id}
                item={{
                  ...item,
                  badge: item.id === "notifications" ? unreadNotificationsCount : item.badge,
                }}
                isActive={activeView === item.id}
                collapsed={!sidebarOpen}
                onClick={() => handleNavClick(item.id)}
              />
            ))}
          </div>

          {/* Create Post Button */}
          <div className="mt-3">
            {sidebarOpen ? (
              <Button
                variant="primary"
                className="w-full rounded-full gap-2"
                onClick={onCreatePost}
              >
                <PlusIcon size={18} />
                <span>New Post</span>
              </Button>
            ) : (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={onCreatePost}
                className="w-full flex items-center justify-center p-2.5 bg-black dark:bg-white text-white dark:text-black rounded-full"
              >
                <PlusIcon size={20} />
              </motion.button>
            )}
          </div>

          {/* Theme Toggle */}
          <div className="mt-2">
            {sidebarOpen ? (
              <button
                onClick={toggleTheme}
                className="flex items-center gap-3 w-full px-3 py-2.5 rounded-full text-sm text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                {theme === "dark" ? <SunIcon size={20} /> : <MoonIcon size={20} />}
                <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
              </button>
            ) : (
              <Tooltip content={theme === "dark" ? "Light Mode" : "Dark Mode"} position="right">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={toggleTheme}
                  className="w-full flex items-center justify-center p-2.5 rounded-full text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  {theme === "dark" ? <SunIcon size={20} /> : <MoonIcon size={20} />}
                </motion.button>
              </Tooltip>
            )}
          </div>

          {/* Collapse Toggle */}
          <div className="mt-2">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-full text-sm text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              {sidebarOpen ? (
                <>
                  <motion.div
                    animate={{ rotate: 180 }}
                    transition={{ duration: 0.2 }}
                  >
                    <MenuIcon size={20} />
                  </motion.div>
                  <span className="text-xs">Collapse</span>
                </>
              ) : (
                <div className="mx-auto">
                  <MenuIcon size={20} />
                </div>
              )}
            </button>
          </div>

          {/* User Profile at Bottom */}
          {profile && (
            <div
              className={cn(
                "mt-2 flex items-center gap-3 px-3 py-2.5 rounded-full cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors",
                !sidebarOpen && "justify-center px-0"
              )}
              onClick={() => handleNavClick("profile")}
            >
              <Avatar
                src={profile.avatar_url}
                name={profile.display_name || profile.username}
                size="sm"
              />
              {sidebarOpen && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {profile.display_name || profile.username}
                  </p>
                  <p className="text-xs text-neutral-500 truncate">@{profile.username}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.aside>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isMobile && sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-black/60 z-40 md:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed left-0 top-0 bottom-0 w-[280px] bg-white dark:bg-black z-50 md:hidden flex flex-col py-4 px-3"
            >
              <div className="flex items-center justify-between mb-6 px-1">
                <ExoticLogo size={28} animated={false} />
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <CloseIcon size={20} />
                </button>
              </div>

              <nav className="flex-1 flex flex-col gap-1">
                {allNavItems.map((item) => (
                  <SidebarNavItem
                    key={item.id}
                    item={{
                      ...item,
                      badge: item.id === "notifications" ? unreadNotificationsCount : item.badge,
                    }}
                    isActive={activeView === item.id}
                    collapsed={false}
                    onClick={() => handleNavClick(item.id)}
                  />
                ))}
              </nav>

              <div className="mt-3">
                <Button
                  variant="primary"
                  className="w-full rounded-full gap-2"
                  onClick={() => {
                    onCreatePost?.();
                    setSidebarOpen(false);
                  }}
                >
                  <PlusIcon size={18} />
                  <span>New Post</span>
                </Button>
              </div>

              <div className="mt-2">
                <button
                  onClick={toggleTheme}
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-full text-sm text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  {theme === "dark" ? <SunIcon size={20} /> : <MoonIcon size={20} />}
                  <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                </button>
              </div>

              {profile && (
                <div
                  className="mt-2 flex items-center gap-3 px-3 py-2.5 rounded-full cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  onClick={() => handleNavClick("profile")}
                >
                  <Avatar
                    src={profile.avatar_url}
                    name={profile.display_name || profile.username}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {profile.display_name || profile.username}
                    </p>
                    <p className="text-xs text-neutral-500 truncate">@{profile.username}</p>
                  </div>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Main scrollable area */}
        <main className="flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Bottom Navigation */}
        {isMobile && (
          <nav className="flex items-center justify-around h-14 bg-white dark:bg-black border-t border-neutral-200 dark:border-neutral-800 shrink-0 px-2 safe-area-bottom">
            {mobileNavItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 p-2 rounded-xl transition-colors relative",
                    isActive ? "text-black dark:text-white" : "text-neutral-400 dark:text-neutral-500"
                  )}
                >
                  <div className="relative">
                    {item.icon}
                    {item.id === "notifications" && unreadNotificationsCount > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 flex items-center justify-center px-1 bg-black dark:bg-white text-white dark:text-black text-[10px] font-medium rounded-full">
                        {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-medium">{item.label}</span>
                  {isActive && (
                    <motion.div
                      layoutId="mobileNavIndicator"
                      className="absolute -top-px left-1/2 -translate-x-1/2 w-6 h-0.5 bg-black dark:bg-white rounded-full"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}
                </button>
              );
            })}
            {/* Center create button */}
            <button
              onClick={onCreatePost}
              className="flex flex-col items-center justify-center gap-0.5 p-2 relative"
            >
              <div className="w-9 h-9 flex items-center justify-center bg-black dark:bg-white text-white dark:text-black rounded-full">
                <PlusIcon size={20} />
              </div>
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}

interface SidebarNavItemProps {
  item: NavItem;
  isActive: boolean;
  collapsed: boolean;
  onClick: () => void;
}

function SidebarNavItem({ item, isActive, collapsed, onClick }: SidebarNavItemProps) {
  const content = (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 py-2.5 rounded-full transition-colors relative w-full",
        collapsed ? "justify-center px-0" : "px-3",
        isActive
          ? "bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white font-semibold"
          : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-900"
      )}
    >
      <div className="relative shrink-0">
        {item.icon}
        {item.id === "notifications" && item.badge && item.badge > 0 && (
          <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 flex items-center justify-center px-1 bg-black dark:bg-white text-white dark:text-black text-[10px] font-medium rounded-full">
            {item.badge > 99 ? "99+" : item.badge}
          </span>
        )}
      </div>
      {!collapsed && (
        <span className="text-sm whitespace-nowrap">{item.label}</span>
      )}
      {isActive && !collapsed && (
        <motion.div
          layoutId="sidebarActiveIndicator"
          className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-black dark:bg-white rounded-full"
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      )}
    </motion.button>
  );

  if (collapsed) {
    return <Tooltip content={item.label} position="right">{content}</Tooltip>;
  }

  return content;
}
