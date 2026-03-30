"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button, Card, Avatar, EmptyState, ScrollArea } from "@/components/ui/Elements";
import { AIIcon, SendIcon, PlusIcon, CopyIcon, CheckIcon, MenuIcon, CloseIcon } from "@/components/ui/Icons";
import { useAuth } from "@/contexts/AuthContext";
import { streamAIResponse, AI_MODELS, type OpenRouterMessage } from "@/lib/openrouter";
import { cn, formatTimeAgo } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface Conversation {
  id: string;
  title: string;
  model: string;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-2 overflow-hidden bg-neutral-900 dark:bg-neutral-950">
      <div className="flex items-center justify-between px-3 py-1.5 bg-neutral-800 dark:bg-neutral-900">
        <span className="text-xs text-neutral-400 font-mono">{language || "code"}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-sm text-neutral-100 font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderMessageContent(content: string) {
  const codeBlockRegex = /```(\w*)\n?([\s\S]*?)```/g;
  const parts: (string | { type: "code"; language: string; code: string })[] = [];
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push(content.slice(lastIndex, match.index));
    }
    parts.push({
      type: "code",
      language: match[1] || "text",
      code: match[2].trim(),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex));
  }

  if (parts.length === 0) {
    parts.push(content);
  }

  return parts.map((part, index) => {
    if (typeof part === "string") {
      const lines = part.split("\n");
      return lines.map((line, lineIndex) => {
        const boldRegex = /\*\*(.*?)\*\*/g;
        const lineParts: React.ReactNode[] = [];
        let lastLineIndex = 0;
        let boldMatch;

        while ((boldMatch = boldRegex.exec(line)) !== null) {
          if (boldMatch.index > lastLineIndex) {
            lineParts.push(line.slice(lastLineIndex, boldMatch.index));
          }
          lineParts.push(
            <strong key={`bold-${index}-${lineIndex}-${boldMatch.index}`} className="font-semibold">
              {boldMatch[1]}
            </strong>
          );
          lastLineIndex = boldMatch.index + boldMatch[0].length;
        }

        if (lastLineIndex < line.length) {
          lineParts.push(line.slice(lastLineIndex));
        }

        return (
          <span key={`line-${index}-${lineIndex}`}>
            {lineParts.length > 0 ? lineParts : line}
            {lineIndex < lines.length - 1 && <br />}
          </span>
        );
      });
    }

    return (
      <CodeBlock key={`code-${index}`} code={part.code} language={part.language} />
    );
  });
}

function ModelSelector({ value, onChange }: { value: string; onChange: (model: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedModel = AI_MODELS.find((m) => m.id === value);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
      >
        <span>{selectedModel?.name || "Select Model"}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="absolute right-0 top-full mt-1 w-56 bg-white dark:bg-neutral-900 shadow-lg z-50 py-1 max-h-80 overflow-y-auto"
          >
            {AI_MODELS.map((model) => (
              <button
                key={model.id}
                onClick={() => {
                  onChange(model.id);
                  setOpen(false);
                }}
                className={cn(
                  "w-full px-3 py-2 text-left text-sm transition-colors flex flex-col",
                  model.id === value
                    ? "bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white"
                    : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                )}
              >
                <span className="font-medium">{model.name}</span>
                <span className="text-xs text-neutral-400">{model.provider}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AIView() {
  const { user, profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [selectedModel, setSelectedModel] = useState("openai/gpt-4o-mini");
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("exotic-ai-conversations");
      if (saved) {
        setConversations(JSON.parse(saved));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (conversations.length > 0) {
      try {
        localStorage.setItem("exotic-ai-conversations", JSON.stringify(conversations));
      } catch {
        // ignore
      }
    }
  }, [conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages]);

  const createNewConversation = useCallback(() => {
    const newConv: Conversation = {
      id: generateId(),
      title: "New Chat",
      model: selectedModel,
      messages: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(newConv.id);
    setInputText("");
    inputRef.current?.focus();
  }, [selectedModel]);

  const handleSendMessage = async () => {
    if (!inputText.trim() || isStreaming) return;

    let conversationId = activeConversationId;

    if (!conversationId) {
      const newConv: Conversation = {
        id: generateId(),
        title: inputText.trim().slice(0, 60),
        model: selectedModel,
        messages: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConv.id);
      conversationId = newConv.id;
    }

    const userMessage: ChatMessage = {
      id: generateId(),
      role: "user",
      content: inputText.trim(),
      created_at: new Date().toISOString(),
    };

    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: "assistant",
      content: "",
      created_at: new Date().toISOString(),
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === conversationId) {
          const updated = {
            ...c,
            messages: [...c.messages, userMessage, assistantMessage],
            updated_at: new Date().toISOString(),
            title: c.messages.length === 0 ? userMessage.content.slice(0, 60) : c.title,
            model: selectedModel,
          };
          return updated;
        }
        return c;
      })
    );

    const currentInput = inputText;
    setInputText("");
    setIsStreaming(true);

    try {
      const conv = conversations.find((c) => c.id === conversationId);
      const allMessages = [...(conv?.messages || []), userMessage];

      const apiMessages: OpenRouterMessage[] = [
        {
          role: "system",
          content: "You are a helpful, friendly AI assistant. Be concise and helpful in your responses.",
        },
        ...allMessages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ];

      let accumulated = "";

      for await (const chunk of streamAIResponse(apiMessages, selectedModel)) {
        accumulated += chunk;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id === conversationId) {
              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMessage.id ? { ...m, content: accumulated } : m
                ),
                updated_at: new Date().toISOString(),
              };
            }
            return c;
          })
        );
      }
    } catch (error) {
      console.error("AI streaming error:", error);
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === conversationId) {
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMessage.id
                  ? { ...m, content: "Sorry, something went wrong. Please try again." }
                  : m
              ),
            };
          }
          return c;
        })
      );
    } finally {
      setIsStreaming(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleCopyMessage = async (messageId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedId(messageId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const deleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
  };

  return (
    <div className="flex h-[calc(100vh-60px)] w-full max-w-5xl mx-auto">
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full flex-shrink-0 overflow-hidden bg-neutral-50 dark:bg-neutral-900"
          >
            <div className="flex flex-col h-full w-[260px]">
              <div className="p-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={createNewConversation}
                  className="w-full gap-1.5"
                >
                  <PlusIcon size={16} />
                  New Chat
                </Button>
              </div>

              <ScrollArea className="flex-1 px-2">
                <div className="space-y-1 pb-3">
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      className="group relative"
                    >
                      <button
                        onClick={() => setActiveConversationId(conv.id)}
                        className={cn(
                          "w-full text-left px-3 py-2 text-sm transition-colors truncate pr-8",
                          conv.id === activeConversationId
                            ? "bg-neutral-200 dark:bg-neutral-700 text-black dark:text-white"
                            : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        )}
                      >
                        {conv.title}
                      </button>
                      <button
                        onClick={() => deleteConversation(conv.id)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 transition-all"
                      >
                        <CloseIcon size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between px-4 py-2 bg-white dark:bg-black">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <MenuIcon size={18} />
            </Button>
            <AIIcon size={20} />
            <span className="text-sm font-medium text-black dark:text-white">AI Assistant</span>
          </div>
          <ModelSelector value={selectedModel} onChange={setSelectedModel} />
        </div>

        <ScrollArea className="flex-1 px-4">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <EmptyState
              icon={<AIIcon size={48} />}
              title="AI Assistant"
              description="Ask me anything. I can help with writing, coding, analysis, brainstorming, and much more."
              action={
                <div className="grid grid-cols-2 gap-2 mt-4 max-w-sm">
                  {["Explain quantum computing", "Write a poem about nature", "Help me debug my code", "Summarize a concept"].map(
                    (suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => {
                          setInputText(suggestion);
                          inputRef.current?.focus();
                        }}
                        className="px-3 py-2 text-xs text-left bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                      >
                        {suggestion}
                      </button>
                    )
                  )}
                </div>
              }
            />
          ) : (
            <div className="py-4 space-y-4">
              <AnimatePresence>
                {activeConversation.messages.map((message, index) => (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className={cn("flex gap-3", message.role === "user" ? "justify-end" : "justify-start")}
                  >
                    {message.role === "assistant" && (
                      <div className="w-8 h-8 rounded-full bg-black dark:bg-white flex items-center justify-center flex-shrink-0 mt-1">
                        <AIIcon size={16} />
                      </div>
                    )}

                    <div
                      className={cn(
                        "max-w-[80%] group relative",
                        message.role === "user"
                          ? "bg-black dark:bg-white text-white dark:text-black px-4 py-2.5 chat-bubble-sent"
                          : "bg-neutral-100 dark:bg-neutral-800 text-black dark:text-white px-4 py-2.5 chat-bubble-received"
                      )}
                    >
                      {message.content ? (
                        <div className="text-sm leading-relaxed whitespace-pre-wrap">
                          {renderMessageContent(message.content)}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 py-1">
                          <motion.div
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1.5, repeat: Infinity, delay: 0 }}
                            className="w-2 h-2 rounded-full bg-neutral-400"
                          />
                          <motion.div
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1.5, repeat: Infinity, delay: 0.2 }}
                            className="w-2 h-2 rounded-full bg-neutral-400"
                          />
                          <motion.div
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1.5, repeat: Infinity, delay: 0.4 }}
                            className="w-2 h-2 rounded-full bg-neutral-400"
                          />
                        </div>
                      )}

                      {message.content && (
                        <button
                          onClick={() => handleCopyMessage(message.id, message.content)}
                          className={cn(
                            "absolute -top-2 transition-opacity",
                            message.role === "user" ? "-left-8" : "-right-8",
                            copiedId === message.id ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                          )}
                        >
                          {copiedId === message.id ? (
                            <CheckIcon size={14} />
                          ) : (
                            <CopyIcon size={14} />
                          )}
                        </button>
                      )}
                    </div>

                    {message.role === "user" && profile && (
                      <Avatar
                        src={profile.avatar_url}
                        name={profile.display_name}
                        size="sm"
                      />
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        <div className="px-4 py-3 bg-white dark:bg-black">
          <div className="flex items-end gap-2 bg-neutral-100 dark:bg-neutral-800 px-4 py-2">
            <textarea
              ref={inputRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              rows={1}
              className="flex-1 bg-transparent text-sm text-black dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 resize-none focus:outline-none min-h-[24px] max-h-[120px]"
            />
            <Button
              size="sm"
              onClick={handleSendMessage}
              disabled={!inputText.trim() || isStreaming}
              loading={isStreaming}
              className="flex-shrink-0"
            >
              <SendIcon size={16} />
            </Button>
          </div>
          <p className="text-xs text-neutral-400 mt-1.5 text-center">
            AI responses are generated. Verify important information.
          </p>
        </div>
      </div>
    </div>
  );
}
