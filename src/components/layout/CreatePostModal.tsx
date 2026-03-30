"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useAppStore } from "@/stores/appStore";
import { Avatar, Button } from "@/components/ui/Elements";
import {
  ImageIcon,
  VideoIcon,
  CloseIcon,
  GlobeIcon,
  UsersIcon,
  ProfileIcon,
} from "@/components/ui/Icons";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { v4 as uuidv4 } from "uuid";

const MAX_CHAR_COUNT = 500;
const MAX_MEDIA_FILES = 4;

type Visibility = "public" | "followers" | "private";

const visibilityOptions: { value: Visibility; label: string; icon: React.ReactNode; description: string }[] = [
  {
    value: "public",
    label: "Public",
    icon: <GlobeIcon size={16} />,
    description: "Everyone can see this post",
  },
  {
    value: "followers",
    label: "Followers",
    icon: <UsersIcon size={16} />,
    description: "Only your followers can see this post",
  },
  {
    value: "private",
    label: "Only Me",
    icon: <ProfileIcon size={16} />,
    description: "Only you can see this post",
  },
];

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MediaFile {
  id: string;
  file: File;
  previewUrl: string;
  type: "image" | "video";
}

export function CreatePostModal({ isOpen, onClose }: CreatePostModalProps) {
  const { user, profile } = useAuth();
  const { addPost } = useAppStore();
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [visibilityDropdownOpen, setVisibilityDropdownOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const charCount = content.length;
  const charPercentage = (charCount / MAX_CHAR_COUNT) * 100;
  const isOverLimit = charCount > MAX_CHAR_COUNT;
  const canPost = content.trim().length > 0 && !isOverLimit && !isSubmitting;

  const autoResize = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 300)}px`;
    }
  }, []);

  useEffect(() => {
    autoResize();
  }, [content, autoResize]);

  useEffect(() => {
    if (isOpen) {
      setContent("");
      setMediaFiles([]);
      setVisibility("public");
      setError(null);
      setIsSubmitting(false);
      setTimeout(() => textareaRef.current?.focus(), 200);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setVisibilityDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles: MediaFile[] = [];
    const remainingSlots = MAX_MEDIA_FILES - mediaFiles.length;

    for (let i = 0; i < Math.min(files.length, remainingSlots); i++) {
      const file = files[i];
      const isVideo = file.type.startsWith("video/");
      const isImage = file.type.startsWith("image/");

      if (!isVideo && !isImage) continue;

      newFiles.push({
        id: uuidv4(),
        file,
        previewUrl: URL.createObjectURL(file),
        type: isVideo ? "video" : "image",
      });
    }

    setMediaFiles((prev) => [...prev, ...newFiles]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeMedia = (id: string) => {
    setMediaFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file) {
        URL.revokeObjectURL(file.previewUrl);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const uploadMedia = async (): Promise<string[]> => {
    if (mediaFiles.length === 0) return [];

    const urls: string[] = [];

    for (const media of mediaFiles) {
      const fileExt = media.file.name.split(".").pop();
      const fileName = `${user?.id}/${uuidv4()}.${fileExt}`;
      const bucketName = media.type === "video" ? "post-videos" : "post-images";

      const { error: uploadError } = await supabase.storage
        .from(bucketName)
        .upload(fileName, media.file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Failed to upload ${media.type}: ${uploadError.message}`);
      }

      const { data } = supabase.storage.from(bucketName).getPublicUrl(fileName);
      urls.push(data.publicUrl);
    }

    return urls;
  };

  const handleSubmit = async () => {
    if (!canPost || !user) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const mediaUrls = await uploadMedia();
      const mediaType = mediaFiles.length === 0
        ? "none"
        : mediaFiles.some((f) => f.type === "video")
          ? "video"
          : "image";

      const { data, error: insertError } = await supabase
        .from("posts")
        .insert({
          user_id: user.id,
          content: content.trim(),
          media_urls: mediaUrls,
          media_type: mediaType,
          likes_count: 0,
          comments_count: 0,
          shares_count: 0,
          bookmarks_count: 0,
          is_pinned: false,
          visibility,
          parent_id: null,
          repost_of: null,
        })
        .select()
        .single();

      if (insertError) {
        throw new Error(insertError.message);
      }

      if (data) {
        addPost({
          ...data,
          media_type: data.media_type as "none" | "image" | "video" | "audio",
          visibility: data.visibility as "public" | "followers" | "private",
          profile: profile || undefined,
        });
      }

      mediaFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
      setContent("");
      setMediaFiles([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create post");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentVisibility = visibilityOptions.find((o) => o.value === visibility)!;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-lg"
          >
            <div className="bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden mx-4 md:mx-0">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3">
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <CloseIcon size={20} />
                </button>
                <h2 className="text-base font-semibold">New Post</h2>
                <Button
                  variant="primary"
                  size="sm"
                  loading={isSubmitting}
                  disabled={!canPost}
                  onClick={handleSubmit}
                  className="rounded-full px-5"
                >
                  Post
                </Button>
              </div>

              <div className="h-px bg-neutral-200 dark:bg-neutral-800" />

              {/* Content */}
              <div className="px-5 py-4 max-h-[70vh] overflow-y-auto">
                {/* User Info & Visibility */}
                <div className="flex items-center gap-3 mb-3">
                  <Avatar
                    src={profile?.avatar_url || ""}
                    name={profile?.display_name || profile?.username || "User"}
                    size="md"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold">
                      {profile?.display_name || profile?.username}
                    </p>
                    <div className="relative" ref={dropdownRef}>
                      <button
                        onClick={() => setVisibilityDropdownOpen(!visibilityDropdownOpen)}
                        className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors"
                      >
                        {currentVisibility.icon}
                        <span>{currentVisibility.label}</span>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>

                      <AnimatePresence>
                        {visibilityDropdownOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.12 }}
                            className="absolute left-0 top-full mt-1 w-52 bg-white dark:bg-neutral-800 shadow-lg shadow-black/10 dark:shadow-black/40 overflow-hidden z-10"
                          >
                            {visibilityOptions.map((option) => (
                              <button
                                key={option.value}
                                onClick={() => {
                                  setVisibility(option.value);
                                  setVisibilityDropdownOpen(false);
                                }}
                                className={cn(
                                  "flex items-center gap-3 w-full px-4 py-2.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors",
                                  visibility === option.value && "bg-neutral-50 dark:bg-neutral-700/50"
                                )}
                              >
                                <span className="text-neutral-500">{option.icon}</span>
                                <div>
                                  <p className="text-sm font-medium">{option.label}</p>
                                  <p className="text-xs text-neutral-500">{option.description}</p>
                                </div>
                                {visibility === option.value && (
                                  <svg className="ml-auto shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                )}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>

                {/* Text Area */}
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="What's happening?"
                  rows={3}
                  className="w-full bg-transparent text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 text-base resize-none focus:outline-none min-h-[80px]"
                />

                {/* Media Previews */}
                <AnimatePresence>
                  {mediaFiles.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className={cn(
                        "grid gap-2 mt-3",
                        mediaFiles.length === 1 ? "grid-cols-1" : "grid-cols-2"
                      )}
                    >
                      {mediaFiles.map((media) => (
                        <motion.div
                          key={media.id}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          className="relative aspect-square bg-neutral-100 dark:bg-neutral-800 overflow-hidden rounded-lg group"
                        >
                          {media.type === "image" ? (
                            <img
                              src={media.previewUrl}
                              alt="Preview"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <video
                              src={media.previewUrl}
                              className="w-full h-full object-cover"
                              muted
                              loop
                              playsInline
                            />
                          )}
                          <button
                            onClick={() => removeMedia(media.id)}
                            className="absolute top-2 right-2 p-1.5 bg-black/70 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/90"
                          >
                            <CloseIcon size={14} />
                          </button>
                          {media.type === "video" && (
                            <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/70 text-white text-xs font-medium rounded">
                              Video
                            </div>
                          )}
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Error Message */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="mt-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm"
                    >
                      {error}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Footer */}
              <div className="h-px bg-neutral-200 dark:bg-neutral-800" />
              <div className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-1">
                  {/* Image Upload */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleMediaSelect}
                    className="hidden"
                  />
                  <button
                    onClick={() => {
                      if (fileInputRef.current) {
                        fileInputRef.current.accept = "image/*";
                        fileInputRef.current.click();
                      }
                    }}
                    disabled={mediaFiles.length >= MAX_MEDIA_FILES}
                    className={cn(
                      "p-2 rounded-full transition-colors",
                      mediaFiles.length >= MAX_MEDIA_FILES
                        ? "opacity-30 cursor-not-allowed"
                        : "hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                    )}
                    title="Add image"
                  >
                    <ImageIcon size={20} />
                  </button>

                  {/* Video Upload */}
                  <button
                    onClick={() => {
                      if (fileInputRef.current) {
                        fileInputRef.current.accept = "video/*";
                        fileInputRef.current.click();
                      }
                    }}
                    disabled={mediaFiles.length >= MAX_MEDIA_FILES}
                    className={cn(
                      "p-2 rounded-full transition-colors",
                      mediaFiles.length >= MAX_MEDIA_FILES
                        ? "opacity-30 cursor-not-allowed"
                        : "hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                    )}
                    title="Add video"
                  >
                    <VideoIcon size={20} />
                  </button>
                </div>

                {/* Character Count */}
                <div className="flex items-center gap-3">
                  <div className="relative w-7 h-7">
                    <svg className="w-7 h-7 -rotate-90" viewBox="0 0 24 24">
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="text-neutral-200 dark:text-neutral-700"
                      />
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray={`${Math.min(charPercentage, 100) * 0.628} 62.8`}
                        strokeLinecap="round"
                        className={cn(
                          isOverLimit
                            ? "text-red-500"
                            : charPercentage > 80
                              ? "text-yellow-500"
                              : "text-neutral-400 dark:text-neutral-500"
                        )}
                      />
                    </svg>
                    {charPercentage > 80 && (
                      <span
                        className={cn(
                          "absolute inset-0 flex items-center justify-center text-[9px] font-bold",
                          isOverLimit ? "text-red-500" : "text-yellow-500"
                        )}
                      >
                        {MAX_CHAR_COUNT - charCount}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-neutral-400">
                    {charCount}/{MAX_CHAR_COUNT}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
