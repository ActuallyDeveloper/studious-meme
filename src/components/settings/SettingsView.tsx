"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button, Input, Toggle, Card, Divider } from "@/components/ui/Elements";
import {
  SettingsIcon,
  ProfileIcon,
  MoonIcon,
  SunIcon,
  NotificationsIcon,
  GlobeIcon,
  CheckIcon,
} from "@/components/ui/Icons";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";

export default function SettingsView() {
  const { user, profile, signOut, updateProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);

  const [notifLikes, setNotifLikes] = useState(true);
  const [notifComments, setNotifComments] = useState(true);
  const [notifFollows, setNotifFollows] = useState(true);
  const [notifMentions, setNotifMentions] = useState(true);
  const [notifMessages, setNotifMessages] = useState(true);
  const [notifQA, setNotifQA] = useState(true);
  const [notifStreams, setNotifStreams] = useState(true);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || "");
      setUsername(profile.username || "");
      setBio(profile.bio || "");
      setWebsite(profile.website || "");
      setIsPrivate(profile.is_private || false);
    }
  }, [profile]);

  useEffect(() => {
    try {
      const savedNotifs = localStorage.getItem("exotic-notif-settings");
      if (savedNotifs) {
        const parsed = JSON.parse(savedNotifs);
        setNotifLikes(parsed.likes ?? true);
        setNotifComments(parsed.comments ?? true);
        setNotifFollows(parsed.follows ?? true);
        setNotifMentions(parsed.mentions ?? true);
        setNotifMessages(parsed.messages ?? true);
        setNotifQA(parsed.qa ?? true);
        setNotifStreams(parsed.streams ?? true);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSaveProfile = async () => {
    if (!profile) return;
    setSaving(true);
    setError("");
    setSaved(false);

    try {
      await updateProfile({
        display_name: displayName.trim(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        website: website.trim(),
        is_private: isPrivate,
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error("Failed to save profile:", err);
      setError("Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    localStorage.setItem(
      "exotic-notif-settings",
      JSON.stringify({
        likes: notifLikes,
        comments: notifComments,
        follows: notifFollows,
        mentions: notifMentions,
        messages: notifMessages,
        qa: notifQA,
        streams: notifStreams,
      })
    );
  }, [notifLikes, notifComments, notifFollows, notifMentions, notifMessages, notifQA, notifStreams]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch (err) {
      console.error("Failed to sign out:", err);
      setSigningOut(false);
    }
  };

  const SectionHeader = ({ icon, title }: { icon: React.ReactNode; title: string }) => (
    <div className="flex items-center gap-2 mb-4">
      <span className="text-neutral-500">{icon}</span>
      <h2 className="text-base font-semibold text-black dark:text-white">{title}</h2>
    </div>
  );

  const SettingRow = ({
    label,
    description,
    children,
  }: {
    label: string;
    description?: string;
    children: React.ReactNode;
  }) => (
    <div className="flex items-center justify-between py-3">
      <div className="flex-1 min-w-0 mr-4">
        <p className="text-sm font-medium text-black dark:text-white">{label}</p>
        {description && (
          <p className="text-xs text-neutral-500 mt-0.5">{description}</p>
        )}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );

  return (
    <div className="w-full max-w-2xl mx-auto pb-8">
      <div className="flex items-center gap-2 px-4 py-3">
        <SettingsIcon size={20} />
        <h1 className="text-lg font-semibold text-black dark:text-white">Settings</h1>
      </div>

      <div className="space-y-6 px-4">
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0 }}
        >
          <SectionHeader icon={<ProfileIcon size={18} />} title="Account" />

          <div className="space-y-3">
            <Input
              label="Display Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your display name"
            />

            <Input
              label="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              prefix="@"
            />

            <div>
              <label className="block text-sm font-medium mb-1.5 text-black dark:text-white">
                Bio
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell people about yourself"
                rows={3}
                className="w-full px-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 resize-none transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20 text-sm"
                maxLength={160}
              />
              <p className="text-xs text-neutral-400 mt-1">{bio.length}/160</p>
            </div>

            <Input
              label="Website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yourwebsite.com"
            />

            <Input
              label="Email"
              value={user?.email || ""}
              disabled
              className="opacity-60 cursor-not-allowed"
            />

            {error && <p className="text-sm text-red-500">{error}</p>}

            <Button onClick={handleSaveProfile} loading={saving} className="w-full">
              {saved ? (
                <span className="flex items-center gap-1.5">
                  <CheckIcon size={16} />
                  Saved
                </span>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </motion.section>

        <Divider />

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <SectionHeader icon={<LockIcon size={18} />} title="Privacy" />

          <SettingRow
            label="Private Account"
            description="Only approved followers can see your posts"
          >
            <Toggle checked={isPrivate} onChange={setIsPrivate} />
          </SettingRow>
        </motion.section>

        <Divider />

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <SectionHeader
            icon={theme === "dark" ? <MoonIcon size={18} /> : <SunIcon size={18} />}
            title="Appearance"
          />

          <SettingRow
            label="Dark Mode"
            description={theme === "dark" ? "Dark theme is active" : "Light theme is active"}
          >
            <Toggle checked={theme === "dark"} onChange={toggleTheme} />
          </SettingRow>
        </motion.section>

        <Divider />

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <SectionHeader icon={<NotificationsIcon size={18} />} title="Notifications" />

          <SettingRow label="Likes" description="When someone likes your post">
            <Toggle checked={notifLikes} onChange={setNotifLikes} />
          </SettingRow>

          <SettingRow label="Comments" description="When someone comments on your post">
            <Toggle checked={notifComments} onChange={setNotifComments} />
          </SettingRow>

          <SettingRow label="Follows" description="When someone follows you">
            <Toggle checked={notifFollows} onChange={setNotifFollows} />
          </SettingRow>

          <SettingRow label="Mentions" description="When someone mentions you">
            <Toggle checked={notifMentions} onChange={setNotifMentions} />
          </SettingRow>

          <SettingRow label="Messages" description="When you receive a new message">
            <Toggle checked={notifMessages} onChange={setNotifMessages} />
          </SettingRow>

          <SettingRow label="Q&A" description="When someone asks you a question">
            <Toggle checked={notifQA} onChange={setNotifQA} />
          </SettingRow>

          <SettingRow label="Streams" description="When someone you follow goes live">
            <Toggle checked={notifStreams} onChange={setNotifStreams} />
          </SettingRow>
        </motion.section>

        <Divider />

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <SectionHeader icon={<GlobeIcon size={18} />} title="About" />

          <div className="space-y-3 text-sm text-neutral-500">
            <div className="flex items-center justify-between py-2">
              <span>Version</span>
              <span className="text-black dark:text-white">1.0.0</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span>Build</span>
              <span className="text-black dark:text-white">Next.js 16 + React 19</span>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed py-2">
              Exotic is a next-generation social media platform. Connect, share, stream, and
              discover. Built with modern web technologies for the best experience.
            </p>
          </div>
        </motion.section>

        <Divider />

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Button
            variant="danger"
            onClick={handleSignOut}
            loading={signingOut}
            className="w-full"
          >
            Sign Out
          </Button>

          <p className="text-xs text-neutral-400 text-center mt-3">
            Signed in as {user?.email || "unknown"}
          </p>
        </motion.section>
      </div>
    </div>
  );
}

function LockIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0110 0v4" />
    </svg>
  );
}
