"use client";

import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { ExoticLogo } from "@/components/ui/ExoticLogo";
import { Button, Input } from "@/components/ui/Elements";
import { MailIcon } from "@/components/ui/Icons";

interface LoginFormProps {
  onSwitchToRegister: () => void;
}

interface FormErrors {
  email?: string;
  password?: string;
  general?: string;
}

export function LoginForm({ onSwitchToRegister }: LoginFormProps) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);

  const validate = useCallback((): FormErrors => {
    const newErrors: FormErrors = {};
    if (!email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Please enter a valid email address";
    }
    if (!forgotPasswordMode) {
      if (!password) {
        newErrors.password = "Password is required";
      } else if (password.length < 6) {
        newErrors.password = "Password must be at least 6 characters";
      }
    }
    return newErrors;
  }, [email, password, forgotPasswordMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    if (forgotPasswordMode) {
      const { supabase } = await import("@/lib/supabase");
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      setLoading(false);
      if (error) {
        setErrors({ general: error.message });
      } else {
        setErrors({});
        setForgotPasswordMode(false);
        setPassword("");
      }
      return;
    }

    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      setErrors({ general: error });
    }
  };

  const formVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: "easeOut" as const, staggerChildren: 0.08 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
  };

  return (
    <motion.div
      variants={formVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-sm mx-auto px-6"
    >
      <motion.div variants={itemVariants} className="flex justify-center mb-10">
        <ExoticLogo size={36} />
      </motion.div>

      <motion.h1
        variants={itemVariants}
        className="text-2xl font-bold text-center text-black dark:text-white mb-2"
      >
        {forgotPasswordMode ? "Reset Password" : "Welcome Back"}
      </motion.h1>

      <motion.p
        variants={itemVariants}
        className="text-sm text-neutral-500 dark:text-neutral-400 text-center mb-8"
      >
        {forgotPasswordMode
          ? "Enter your email to receive a reset link"
          : "Sign in to your Exotic account"}
      </motion.p>

      {errors.general && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm text-center"
        >
          {errors.general}
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <motion.div variants={itemVariants}>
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
        </motion.div>

        {!forgotPasswordMode && (
          <motion.div variants={itemVariants}>
            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              error={errors.password}
              autoComplete="current-password"
            />
          </motion.div>
        )}

        {!forgotPasswordMode && (
          <motion.div variants={itemVariants} className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setForgotPasswordMode(true);
                setErrors({});
              }}
              className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
            >
              Forgot password?
            </button>
          </motion.div>
        )}

        <motion.div variants={itemVariants}>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            className="w-full rounded-lg"
          >
            {forgotPasswordMode ? "Send Reset Link" : "Sign In"}
          </Button>
        </motion.div>

        {forgotPasswordMode && (
          <motion.div variants={itemVariants}>
            <Button
              type="button"
              variant="ghost"
              size="md"
              className="w-full"
              onClick={() => {
                setForgotPasswordMode(false);
                setErrors({});
              }}
            >
              Back to Sign In
            </Button>
          </motion.div>
        )}
      </form>

      <motion.div
        variants={itemVariants}
        className="mt-8 flex items-center gap-4"
      >
        <div className="flex-1 h-px bg-neutral-200 dark:bg-neutral-800" />
        <span className="text-xs text-neutral-400 dark:text-neutral-500">or</span>
        <div className="flex-1 h-px bg-neutral-200 dark:bg-neutral-800" />
      </motion.div>

      <motion.div variants={itemVariants} className="mt-6 text-center">
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Don&apos;t have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="text-black dark:text-white font-semibold hover:underline"
          >
            Sign up
          </button>
        </p>
      </motion.div>
    </motion.div>
  );
}
