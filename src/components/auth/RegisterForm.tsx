"use client";

import { useState, useCallback, useEffect, useRef, useTransition } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { ExoticLogo } from "@/components/ui/ExoticLogo";
import { Button, Input } from "@/components/ui/Elements";
import { CheckIcon } from "@/components/ui/Icons";

interface RegisterFormProps {
  onSwitchToLogin: () => void;
}

interface FormErrors {
  email?: string;
  username?: string;
  displayName?: string;
  password?: string;
  confirmPassword?: string;
  general?: string;
}

type Step = "account" | "profile" | "security";

const STEPS: Step[] = ["account", "profile", "security"];
const STEP_LABELS: Record<Step, string> = {
  account: "Account",
  profile: "Profile",
  security: "Security",
};

export function RegisterForm({ onSwitchToLogin }: RegisterFormProps) {
  const { signUp } = useAuth();

  const [step, setStep] = useState<Step>("account");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const usernameTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, startUsernameTransition] = useTransition();

  const currentStepIndex = STEPS.indexOf(step);

  const checkUsernameAvailability = useCallback((name: string) => {
    if (usernameTimeoutRef.current) clearTimeout(usernameTimeoutRef.current);
    usernameTimeoutRef.current = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", name.toLowerCase())
        .maybeSingle();
      setUsernameAvailable(data === null);
      setCheckingUsername(false);
    }, 500);
  }, []);

  useEffect(() => {
    if (username.length < 3) return;
    startUsernameTransition(() => setCheckingUsername(true));
    checkUsernameAvailability(username);

    return () => {
      if (usernameTimeoutRef.current) clearTimeout(usernameTimeoutRef.current);
    };
  }, [username, checkUsernameAvailability]);

  const validateStep = useCallback((): FormErrors => {
    const newErrors: FormErrors = {};

    if (step === "account") {
      if (!email.trim()) {
        newErrors.email = "Email is required";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        newErrors.email = "Please enter a valid email address";
      }
      if (!username.trim()) {
        newErrors.username = "Username is required";
      } else if (username.length < 3) {
        newErrors.username = "Username must be at least 3 characters";
      } else if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        newErrors.username = "Username can only contain letters, numbers, and underscores";
      } else if (usernameAvailable === false) {
        newErrors.username = "This username is already taken";
      }
    }

    if (step === "profile") {
      if (!displayName.trim()) {
        newErrors.displayName = "Display name is required";
      } else if (displayName.length > 50) {
        newErrors.displayName = "Display name must be 50 characters or less";
      }
    }

    if (step === "security") {
      if (!password) {
        newErrors.password = "Password is required";
      } else if (password.length < 8) {
        newErrors.password = "Password must be at least 8 characters";
      } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
        newErrors.password = "Password must contain uppercase, lowercase, and a number";
      }
      if (!confirmPassword) {
        newErrors.confirmPassword = "Please confirm your password";
      } else if (password !== confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match";
      }
    }

    return newErrors;
  }, [step, email, username, usernameAvailable, displayName, password, confirmPassword]);

  const handleNext = () => {
    const validationErrors = validateStep();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < STEPS.length) {
      setStep(STEPS[nextIndex]);
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setStep(STEPS[prevIndex]);
      setErrors({});
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateStep();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    const { error } = await signUp(email, password, username.toLowerCase(), displayName);
    setLoading(false);

    if (error) {
      setErrors({ general: error });
    }
  };

  const stepVariants = {
    enter: { opacity: 0, x: 40 },
    center: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -40 },
  };

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: "easeOut" as const },
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-sm mx-auto px-6"
    >
      <div className="flex justify-center mb-10">
        <ExoticLogo size={36} />
      </div>

      <h1 className="text-2xl font-bold text-center text-black dark:text-white mb-2">
        Create Account
      </h1>
      <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center mb-8">
        Join Exotic and start connecting
      </p>

      <div className="flex items-center gap-2 mb-8">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1 flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0 transition-colors ${
                i < currentStepIndex
                  ? "bg-black dark:bg-white text-white dark:text-black"
                  : i === currentStepIndex
                    ? "bg-black dark:bg-white text-white dark:text-black"
                    : "bg-neutral-200 dark:bg-neutral-800 text-neutral-500"
              }`}
            >
              {i < currentStepIndex ? <CheckIcon size={14} /> : i + 1}
            </div>
            <span
              className={`text-xs font-medium hidden sm:block ${
                i <= currentStepIndex
                  ? "text-black dark:text-white"
                  : "text-neutral-400 dark:text-neutral-600"
              }`}
            >
              {STEP_LABELS[s]}
            </span>
            {i < STEPS.length - 1 && (
              <div
                className={`flex-1 h-px ${
                  i < currentStepIndex
                    ? "bg-black dark:bg-white"
                    : "bg-neutral-200 dark:bg-neutral-800"
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {errors.general && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm text-center"
        >
          {errors.general}
        </motion.div>
      )}

      <form onSubmit={handleSubmit}>
        <motion.div
          key={step}
          variants={stepVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.25 }}
          className="flex flex-col gap-4"
        >
          {step === "account" && (
            <>
              <Input
                label="Email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                error={errors.email}
                autoComplete="email"
              />
              <div className="relative">
                <Input
                  label="Username"
                  type="text"
                  placeholder="Choose a username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.replace(/\s/g, ""));
                    if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
                  }}
                  error={errors.username}
                  autoComplete="username"
                />
                {username.length >= 3 && !errors.username && (
                  <div className="absolute right-3 top-9">
                    {checkingUsername ? (
                      <div className="w-4 h-4 border-2 border-neutral-300 dark:border-neutral-600 border-t-black dark:border-t-white rounded-full animate-spin" />
                    ) : usernameAvailable === true ? (
                      <span className="text-green-500">
                        <CheckIcon size={16} />
                      </span>
                    ) : usernameAvailable === false ? (
                      <span className="text-red-500 text-xs font-medium">Taken</span>
                    ) : null}
                  </div>
                )}
              </div>
            </>
          )}

          {step === "profile" && (
            <>
              <Input
                label="Display Name"
                type="text"
                placeholder="How should we call you?"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (errors.displayName) setErrors((prev) => ({ ...prev, displayName: undefined }));
                }}
                error={errors.displayName}
                maxLength={50}
              />
              <div className="p-4 bg-neutral-50 dark:bg-neutral-900">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">Preview</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center text-sm font-semibold text-neutral-500">
                    {(displayName || "U")[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-black dark:text-white">
                      {displayName || "Your Name"}
                    </p>
                    <p className="text-xs text-neutral-500">@{username || "username"}</p>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === "security" && (
            <>
              <Input
                label="Password"
                type="password"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
                error={errors.password}
                autoComplete="new-password"
              />
              <Input
                label="Confirm Password"
                type="password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }}
                error={errors.confirmPassword}
                autoComplete="new-password"
              />
              <div className="flex flex-col gap-1.5">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Password must contain:</p>
                <div className="flex flex-col gap-1">
                  <PasswordRule satisfied={password.length >= 8} label="At least 8 characters" />
                  <PasswordRule satisfied={/[a-z]/.test(password)} label="One lowercase letter" />
                  <PasswordRule satisfied={/[A-Z]/.test(password)} label="One uppercase letter" />
                  <PasswordRule satisfied={/\d/.test(password)} label="One number" />
                </div>
              </div>
            </>
          )}
        </motion.div>

        <div className="flex gap-3 mt-6">
          {step !== "account" && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="flex-1 rounded-lg"
              onClick={handleBack}
            >
              Back
            </Button>
          )}

          {step !== "security" ? (
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="flex-1 rounded-lg"
              onClick={handleNext}
              disabled={step === "account" && checkingUsername}
            >
              Continue
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="flex-1 rounded-lg"
            >
              Create Account
            </Button>
          )}
        </div>
      </form>

      <div className="mt-8 flex items-center gap-4">
        <div className="flex-1 h-px bg-neutral-200 dark:bg-neutral-800" />
        <span className="text-xs text-neutral-400 dark:text-neutral-500">or</span>
        <div className="flex-1 h-px bg-neutral-200 dark:bg-neutral-800" />
      </div>

      <div className="mt-6 text-center">
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Already have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="text-black dark:text-white font-semibold hover:underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </motion.div>
  );
}

function PasswordRule({ satisfied, label }: { satisfied: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          satisfied ? "bg-green-500" : "bg-neutral-300 dark:bg-neutral-600"
        }`}
      >
        {satisfied && (
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </div>
      <span
        className={`text-xs transition-colors ${
          satisfied ? "text-green-600 dark:text-green-400" : "text-neutral-400 dark:text-neutral-500"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
