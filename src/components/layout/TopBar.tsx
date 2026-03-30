"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/appStore";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, Button, Badge } from "@/components/ui/Elements";
import { ExoticIcon } from "@/components/ui/ExoticLogo";
import {
  NotificationsIcon,
  SunIcon,
  MoonIcon,
  PlusIcon,
  MenuIcon,
  SettingsIcon,
  ProfileIcon,
  CloseIcon,
} from "@/components/ui/Icons";
import { cn } from "@/lib/utils";

interface TopBarProps {
  onMenuToggle?: () => void;
  onCreatePost?: () => void;
}

export function TopBar({ onMenuToggle, onCreatePost }: TopBarProps) {
  const { theme, toggleTheme, unreadNotificationsCount, setActiveView, setSidebarOpen } = useAppStore();
  const { profile, signOut } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
      setDropdownOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [handleClickOutside]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setActiveView("explore");
      setSearchOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setSearchOpen(false);
      setSearchQuery("");
    }
  };

  return (
    <header className="flex items-center justify-between h-14 px-4 bg-white dark:bg-black shrink-0">
      {/* Left Section */}
      <div className="flex items-center gap-3">
        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setSidebarOpen(true)}
          className="md:hidden p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <MenuIcon size={22} />
        </button>

        {/* Mobile Logo */}
        <div className="md:hidden">
          <ExoticIcon size={26} />
        </div>

        {/* Desktop: Search */}
        <div className="hidden md:flex items-center">
          <AnimatePresence mode="wait">
            {searchOpen ? (
              <motion.form
                key="search-form"
                initial={{ width: 40, opacity: 0.5 }}
                animate={{ width: 320, opacity: 1 }}
                exit={{ width: 40, opacity: 0.5 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                onSubmit={handleSearchSubmit}
                className="flex items-center"
              >
                <div className="relative w-full">
                  <SearchIcon size={18} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Search Exotic..."
                    className="w-full h-10 pl-10 pr-10 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20 rounded-full"
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500">
                    <SearchIcon size={18} />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery("");
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
                  >
                    <CloseIcon size={16} />
                  </button>
                </div>
              </motion.form>
            ) : (
              <motion.button
                key="search-button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSearchOpen(true)}
                className="flex items-center gap-2 h-10 px-4 bg-neutral-100 dark:bg-neutral-800 rounded-full text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
              >
                <SearchIcon size={18} />
                <span className="text-sm">Search</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-1">
        {/* Mobile Search Toggle */}
        <button
          onClick={() => setSearchOpen(!searchOpen)}
          className="md:hidden p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          {searchOpen ? <CloseIcon size={22} /> : <SearchIcon size={22} />}
        </button>

        {/* Create Post */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onCreatePost}
          className="hidden md:flex items-center gap-2 h-9 px-4 bg-black dark:bg-white text-white dark:text-black rounded-full text-sm font-medium transition-colors"
        >
          <PlusIcon size={16} />
          <span>Post</span>
        </motion.button>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <SunIcon size={22} /> : <MoonIcon size={22} />}
        </button>

        {/* Notifications */}
        <button
          onClick={() => setActiveView("notifications")}
          className="relative p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <NotificationsIcon size={22} />
          {unreadNotificationsCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 bg-black dark:bg-white text-white dark:text-black text-[10px] font-bold rounded-full"
            >
              {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
            </motion.span>
          )}
        </button>

        {/* User Avatar Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <Avatar
              src={profile?.avatar_url || ""}
              name={profile?.display_name || profile?.username || "User"}
              size="sm"
            />
          </button>

          <AnimatePresence>
            {dropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-neutral-900 shadow-xl shadow-black/10 dark:shadow-black/40 overflow-hidden z-50"
              >
                {profile && (
                  <div className="px-4 py-3">
                    <p className="text-sm font-semibold truncate">
                      {profile.display_name || profile.username}
                    </p>
                    <p className="text-xs text-neutral-500 truncate">@{profile.username}</p>
                  </div>
                )}
                <div className="h-px bg-neutral-200 dark:bg-neutral-800" />
                <button
                  onClick={() => {
                    setActiveView("profile");
                    setDropdownOpen(false);
                  }}
                  className="flex items-center gap-3 w-full px-4 py-2.5 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <ProfileIcon size={18} />
                  <span>Profile</span>
                </button>
                <button
                  onClick={() => {
                    setActiveView("settings");
                    setDropdownOpen(false);
                  }}
                  className="flex items-center gap-3 w-full px-4 py-2.5 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <SettingsIcon size={18} />
                  <span>Settings</span>
                </button>
                <div className="h-px bg-neutral-200 dark:bg-neutral-800" />
                <button
                  onClick={() => {
                    signOut();
                    setDropdownOpen(false);
                  }}
                  className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Log Out</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile Search Dropdown */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-14 px-4 py-3 bg-white dark:bg-black z-30 md:hidden"
          >
            <form onSubmit={handleSearchSubmit} className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500">
                <SearchIcon size={18} />
              </div>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search Exotic..."
                className="w-full h-10 pl-10 pr-4 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 text-sm focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20 rounded-full"
              />
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function SearchIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}
