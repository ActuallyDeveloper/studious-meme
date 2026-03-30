"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button, Textarea, Card, Tabs, Toggle, Avatar, EmptyState } from "@/components/ui/Elements";
import { QAIcon, HeartIcon, ShareIcon, AnonymousIcon, SendIcon, CheckIcon } from "@/components/ui/Icons";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/stores/appStore";
import { cn, formatTimeAgo, formatNumber } from "@/lib/utils";
import type { QAQuestion } from "@/types";

interface QAViewProps {
  profileId?: string;
}

type QATab = "received" | "answered" | "sent";

export default function QAView({ profileId }: QAViewProps) {
  const { user, profile } = useAuth();
  const { qaQuestions, setQAQuestions, addQAQuestion, updateQAQuestion } = useAppStore();
  const [activeTab, setActiveTab] = useState<QATab>("received");
  const [questionText, setQuestionText] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [answerText, setAnswerText] = useState<Record<string, string>>({});
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [likedQuestions, setLikedQuestions] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  const targetId = profileId || user?.id;

  const fetchQuestions = useCallback(async () => {
    if (!targetId) return;
    setLoading(true);

    try {
      if (activeTab === "received" || activeTab === "answered") {
        const { data, error } = await supabase
          .from("qa_questions")
          .select("*")
          .eq("receiver_id", targetId)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const questions = data || [];

        const senderIds = questions
          .filter((q) => q.sender_id && !q.is_anonymous)
          .map((q) => q.sender_id as string);

        let profilesMap: Record<string, { display_name: string; username: string; avatar_url: string }> = {};
        if (senderIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id, display_name, username, avatar_url")
            .in("id", [...new Set(senderIds)]);

          if (profiles) {
            profilesMap = Object.fromEntries(profiles.map((p) => [p.id, p]));
          }
        }

        const enriched: QAQuestion[] = questions.map((q) => ({
          ...q,
          sender_profile: q.sender_id && !q.is_anonymous ? profilesMap[q.sender_id as string] : undefined,
          receiver_profile: undefined,
        }));

        setQAQuestions(enriched);
      } else {
        const { data, error } = await supabase
          .from("qa_questions")
          .select("*")
          .eq("sender_id", targetId)
          .eq("is_anonymous", false)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const questions = data || [];

        const receiverIds = questions.map((q) => q.receiver_id);

        let profilesMap: Record<string, { display_name: string; username: string; avatar_url: string }> = {};
        if (receiverIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id, display_name, username, avatar_url")
            .in("id", [...new Set(receiverIds)]);

          if (profiles) {
            profilesMap = Object.fromEntries(profiles.map((p) => [p.id, p]));
          }
        }

        const enriched: QAQuestion[] = questions.map((q) => ({
          ...q,
          receiver_profile: profilesMap[q.receiver_id],
        }));

        setQAQuestions(enriched);
      }

      if (user) {
        const { data: likes } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", user.id)
          .is("comment_id", null);

        if (likes) {
          setLikedQuestions(new Set(likes.map((l) => l.post_id).filter(Boolean) as string[]));
        }
      }
    } catch (err) {
      console.error("Failed to fetch Q&A questions:", err);
    } finally {
      setLoading(false);
    }
  }, [targetId, activeTab, user, setQAQuestions]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  useEffect(() => {
    if (!targetId) return;

    const channel = supabase
      .channel(`qa-realtime-${targetId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "qa_questions",
          filter: `receiver_id=eq.${targetId}`,
        },
        (payload) => {
          addQAQuestion(payload.new as QAQuestion);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "qa_questions",
          filter: `receiver_id=eq.${targetId}`,
        },
        (payload) => {
          updateQAQuestion(payload.new.id, payload.new as Partial<QAQuestion>);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [targetId, addQAQuestion, updateQAQuestion]);

  const handleSendQuestion = async () => {
    if (!questionText.trim() || !targetId || !user) return;

    setSending(true);
    try {
      const { data, error } = await supabase
        .from("qa_questions")
        .insert({
          sender_id: isAnonymous ? null : user.id,
          receiver_id: targetId,
          content: questionText.trim(),
          is_anonymous: isAnonymous,
          is_answered: false,
          answer: null,
          likes_count: 0,
        })
        .select()
        .single();

      if (error) throw error;

      if (data) {
        addQAQuestion({ ...data, sender_profile: isAnonymous ? undefined : profile || undefined });
      }

      setQuestionText("");
      setIsAnonymous(false);
    } catch (err) {
      console.error("Failed to send question:", err);
    } finally {
      setSending(false);
    }
  };

  const handleAnswerQuestion = async (questionId: string) => {
    const answer = answerText[questionId]?.trim();
    if (!answer) return;

    setAnswering(true);
    try {
      const { error } = await supabase
        .from("qa_questions")
        .update({
          answer,
          is_answered: true,
          answered_at: new Date().toISOString(),
        })
        .eq("id", questionId);

      if (error) throw error;

      updateQAQuestion(questionId, {
        answer,
        is_answered: true,
        answered_at: new Date().toISOString(),
      });

      setAnsweringId(null);
      setAnswerText((prev) => {
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
    } catch (err) {
      console.error("Failed to answer question:", err);
    } finally {
      setAnswering(false);
    }
  };

  const handleLikeQuestion = async (question: QAQuestion) => {
    if (!user) return;

    const isLiked = likedQuestions.has(question.id);

    try {
      if (isLiked) {
        await supabase
          .from("likes")
          .delete()
          .eq("user_id", user.id)
          .eq("post_id", question.id);

        setLikedQuestions((prev) => {
          const next = new Set(prev);
          next.delete(question.id);
          return next;
        });

        updateQAQuestion(question.id, {
          likes_count: Math.max(0, question.likes_count - 1),
        });
      } else {
        await supabase.from("likes").insert({
          user_id: user.id,
          post_id: question.id,
          comment_id: null,
        });

        setLikedQuestions((prev) => new Set(prev).add(question.id));

        updateQAQuestion(question.id, {
          likes_count: question.likes_count + 1,
        });
      }
    } catch (err) {
      console.error("Failed to toggle like:", err);
    }
  };

  const handleShareLink = async () => {
    if (!targetId) return;
    const url = `${window.location.origin}/profile/${targetId}/qa`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const filteredQuestions = qaQuestions.filter((q) => {
    if (activeTab === "received") return !q.is_answered;
    if (activeTab === "answered") return q.is_answered;
    return true;
  });

  const tabItems = [
    { id: "received", label: "Received", count: qaQuestions.filter((q) => !q.is_answered).length },
    { id: "answered", label: "Answered", count: qaQuestions.filter((q) => q.is_answered).length },
    { id: "sent", label: "Sent" },
  ];

  const isOwnProfile = !profileId || profileId === user?.id;

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <QAIcon size={20} />
          <h1 className="text-lg font-semibold text-black dark:text-white">Questions & Answers</h1>
        </div>
        <Button variant="ghost" size="sm" onClick={handleShareLink} className="gap-1.5">
          {copied ? <CheckIcon size={16} /> : <ShareIcon size={16} />}
          <span className="text-xs">{copied ? "Copied" : "Share"}</span>
        </Button>
      </div>

      <Tabs tabs={tabItems} activeTab={activeTab} onChange={(id) => setActiveTab(id as QATab)} />

      {isOwnProfile && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 py-3 bg-neutral-50 dark:bg-neutral-900"
        >
          <Textarea
            placeholder="Ask yourself a question to showcase..."
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            rows={2}
            className="mb-2"
          />
          <div className="flex items-center justify-between">
            <Toggle
              checked={isAnonymous}
              onChange={setIsAnonymous}
              label="Post anonymously"
            />
            <Button
              size="sm"
              onClick={handleSendQuestion}
              loading={sending}
              disabled={!questionText.trim()}
              className="gap-1.5"
            >
              <SendIcon size={14} />
              Ask
            </Button>
          </div>
        </motion.div>
      )}

      {!isOwnProfile && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 py-3 bg-neutral-50 dark:bg-neutral-900"
        >
          <Textarea
            placeholder="Ask a question..."
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            rows={2}
            className="mb-2"
          />
          <div className="flex items-center justify-between">
            <Toggle
              checked={isAnonymous}
              onChange={setIsAnonymous}
              label="Ask anonymously"
            />
            <Button
              size="sm"
              onClick={handleSendQuestion}
              loading={sending}
              disabled={!questionText.trim()}
              className="gap-1.5"
            >
              <SendIcon size={14} />
              Send
            </Button>
          </div>
        </motion.div>
      )}

      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-full bg-neutral-200 dark:bg-neutral-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-24 bg-neutral-200 dark:bg-neutral-800 rounded" />
                  <div className="h-4 w-full bg-neutral-200 dark:bg-neutral-800 rounded" />
                  <div className="h-4 w-3/4 bg-neutral-200 dark:bg-neutral-800 rounded" />
                </div>
              </div>
            </div>
          ))
        ) : filteredQuestions.length === 0 ? (
          <EmptyState
            icon={<QAIcon size={40} />}
            title={
              activeTab === "received"
                ? "No pending questions"
                : activeTab === "answered"
                  ? "No answered questions yet"
                  : "No sent questions"
            }
            description={
              activeTab === "received"
                ? "New questions will appear here"
                : activeTab === "answered"
                  ? "Questions you've answered will show here"
                  : "Questions you've asked others will appear here"
            }
          />
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredQuestions.map((question, index) => (
              <motion.div
                key={question.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="p-4">
                  <div className="flex gap-3">
                    {question.is_anonymous ? (
                      <Avatar src="" name="Anonymous" size="md" />
                    ) : question.sender_profile ? (
                      <Avatar
                        src={question.sender_profile.avatar_url}
                        name={question.sender_profile.display_name}
                        size="md"
                      />
                    ) : (
                      <Avatar src="" name="User" size="md" />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {question.is_anonymous ? (
                          <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                            <AnonymousIcon size={14} />
                            Anonymous
                          </span>
                        ) : question.sender_profile ? (
                          <span className="text-sm font-medium text-black dark:text-white">
                            {question.sender_profile.display_name}
                          </span>
                        ) : (
                          <span className="text-sm font-medium text-neutral-500">User</span>
                        )}
                        <span className="text-xs text-neutral-400">
                          {formatTimeAgo(question.created_at)}
                        </span>
                      </div>

                      <p className="text-sm text-black dark:text-white mb-2">{question.content}</p>

                      {question.is_answered && question.answer ? (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="bg-neutral-100 dark:bg-neutral-800 px-3 py-2 mb-2"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            {question.receiver_profile ? (
                              <Avatar
                                src={question.receiver_profile.avatar_url}
                                name={question.receiver_profile.display_name}
                                size="xs"
                              />
                            ) : null}
                            <span className="text-xs font-medium text-black dark:text-white">
                              {question.receiver_profile?.display_name || "Answer"}
                            </span>
                          </div>
                          <p className="text-sm text-neutral-700 dark:text-neutral-300">
                            {question.answer}
                          </p>
                        </motion.div>
                      ) : (
                        isOwnProfile && (
                          <div className="mb-2">
                            {answeringId === question.id ? (
                              <div className="space-y-2">
                                <Textarea
                                  placeholder="Write your answer..."
                                  value={answerText[question.id] || ""}
                                  onChange={(e) =>
                                    setAnswerText((prev) => ({
                                      ...prev,
                                      [question.id]: e.target.value,
                                    }))
                                  }
                                  rows={2}
                                  className="text-sm"
                                />
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() => handleAnswerQuestion(question.id)}
                                    loading={answering}
                                    disabled={!answerText[question.id]?.trim()}
                                  >
                                    Post Answer
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setAnsweringId(null);
                                      setAnswerText((prev) => {
                                        const next = { ...prev };
                                        delete next[question.id];
                                        return next;
                                      });
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setAnsweringId(question.id)}
                              >
                                Answer
                              </Button>
                            )}
                          </div>
                        )
                      )}

                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => handleLikeQuestion(question)}
                          className={cn(
                            "flex items-center gap-1 text-sm transition-colors",
                            likedQuestions.has(question.id)
                              ? "text-red-500"
                              : "text-neutral-500 hover:text-red-500"
                          )}
                        >
                          <HeartIcon
                            size={16}
                            filled={likedQuestions.has(question.id)}
                          />
                          {question.likes_count > 0 && (
                            <span>{formatNumber(question.likes_count)}</span>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
