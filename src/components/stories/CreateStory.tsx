"use client";

import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/Elements";
import { ImageIcon, VideoIcon, CloseIcon, PlusIcon } from "@/components/ui/Icons";

interface CreateStoryProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export function CreateStory({ isOpen, onClose, onCreated }: CreateStoryProps) {
  const { user } = useAuth();
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string>("");
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [duration, setDuration] = useState(5);
  const [textOverlay, setTextOverlay] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = useCallback(() => {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(null);
    setMediaPreview("");
    setMediaType("image");
    setDuration(5);
    setTextOverlay("");
    setError(null);
    setUploading(false);
  }, [mediaPreview]);

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      setError("Please select an image or video file.");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError("File size must be less than 50MB.");
      return;
    }

    if (mediaPreview) URL.revokeObjectURL(mediaPreview);

    setMediaFile(file);
    const url = URL.createObjectURL(file);
    setMediaPreview(url);
    setMediaType(isVideo ? "video" : "image");
    setError(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      setError("Please select an image or video file.");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError("File size must be less than 50MB.");
      return;
    }

    if (mediaPreview) URL.revokeObjectURL(mediaPreview);

    setMediaFile(file);
    const url = URL.createObjectURL(file);
    setMediaPreview(url);
    setMediaType(isVideo ? "video" : "image");
    setError(null);
  };

  const handlePost = async () => {
    if (!mediaFile || !user) return;

    setUploading(true);
    setError(null);

    try {
      const fileExt = mediaFile.name.split(".").pop() || (mediaType === "video" ? "mp4" : "jpg");
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("stories")
        .upload(fileName, mediaFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

      const { data: urlData } = supabase.storage
        .from("stories")
        .getPublicUrl(fileName);

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);

      const { error: insertError } = await supabase.from("stories").insert({
        user_id: user.id,
        media_url: urlData.publicUrl,
        media_type: mediaType,
        duration: duration,
        views_count: 0,
        expires_at: expiresAt.toISOString(),
      });

      if (insertError) throw new Error(`Failed to create story: ${insertError.message}`);

      resetState();
      onCreated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred while creating your story.");
    } finally {
      setUploading(false);
    }
  };

  const durationOptions = [3, 5, 7, 10, 15];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/60 z-50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md"
          >
            <div className="bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4">
                <button
                  onClick={handleClose}
                  className="text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
                >
                  <CloseIcon size={20} />
                </button>
                <h2 className="text-base font-semibold text-black dark:text-white">
                  Create Story
                </h2>
                <Button
                  size="sm"
                  onClick={handlePost}
                  disabled={!mediaFile || uploading}
                  loading={uploading}
                >
                  Share
                </Button>
              </div>

              <div className="overflow-y-auto max-h-[75vh]">
                <div
                  className="relative aspect-[9/16] max-h-[400px] bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center overflow-hidden"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                >
                  {mediaPreview ? (
                    <div className="relative w-full h-full">
                      {mediaType === "image" ? (
                        <img
                          src={mediaPreview}
                          alt="Story preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video
                          src={mediaPreview}
                          className="w-full h-full object-cover"
                          autoPlay
                          loop
                          muted
                          playsInline
                        />
                      )}
                      {textOverlay && (
                        <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
                          <p className="text-white text-2xl font-bold text-center drop-shadow-lg break-words max-w-full">
                            {textOverlay}
                          </p>
                        </div>
                      )}
                      <button
                        onClick={() => {
                          if (mediaPreview) URL.revokeObjectURL(mediaPreview);
                          setMediaFile(null);
                          setMediaPreview("");
                          setTextOverlay("");
                        }}
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70 transition-colors"
                      >
                        <CloseIcon size={16} />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center gap-4 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors p-8"
                    >
                      <div className="w-16 h-16 rounded-full bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center">
                        <PlusIcon size={28} />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-medium text-black dark:text-white mb-1">
                          Upload media
                        </p>
                        <p className="text-xs text-neutral-500">
                          Drag and drop or tap to browse
                        </p>
                        <p className="text-xs text-neutral-400 mt-1">
                          Supports images and videos up to 50MB
                        </p>
                      </div>
                    </button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </div>

                {error && (
                  <div className="px-5 py-3">
                    <p className="text-sm text-red-500">{error}</p>
                  </div>
                )}

                {mediaFile && (
                  <div className="px-5 py-4 space-y-4">
                    <div className="flex items-center gap-3 p-3 bg-neutral-50 dark:bg-neutral-800">
                      {mediaType === "image" ? (
                        <ImageIcon size={20} />
                      ) : (
                        <VideoIcon size={20} />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-black dark:text-white truncate">
                          {mediaFile.name}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {(mediaFile.size / (1024 * 1024)).toFixed(1)} MB
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2 block uppercase tracking-wide">
                        Text Overlay
                      </label>
                      <input
                        type="text"
                        value={textOverlay}
                        onChange={(e) => setTextOverlay(e.target.value)}
                        placeholder="Add text to your story..."
                        maxLength={100}
                        className="w-full px-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white text-sm placeholder-neutral-500 dark:placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/20"
                      />
                      <p className="text-xs text-neutral-400 mt-1">
                        {textOverlay.length}/100
                      </p>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2 block uppercase tracking-wide">
                        Story Duration
                      </label>
                      <div className="flex gap-2">
                        {durationOptions.map((d) => (
                          <button
                            key={d}
                            onClick={() => setDuration(d)}
                            className={`flex-1 py-2 text-sm font-medium transition-colors ${
                              duration === d
                                ? "bg-black dark:bg-white text-white dark:text-black"
                                : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                            }`}
                          >
                            {d}s
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-neutral-400 mt-1">
                        Auto-advance after {duration} seconds
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
