"use client";

import { motion } from "framer-motion";

interface ExoticLogoProps {
  size?: number;
  className?: string;
  animated?: boolean;
}

export function ExoticLogo({ size = 32, className = "", animated = true }: ExoticLogoProps) {
  return (
    <motion.div
      className={`inline-flex items-center gap-2 ${className}`}
      whileHover={animated ? { scale: 1.05 } : undefined}
      whileTap={animated ? { scale: 0.95 } : undefined}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <clipPath id="hexClip">
            <polygon points="24,2 44,14 44,34 24,46 4,34 4,14" />
          </clipPath>
        </defs>
        <polygon
          points="24,2 44,14 44,34 24,46 4,34 4,14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className="text-current"
        >
          {animated && (
            <animate
              attributeName="stroke-dasharray"
              values="0,200;200,0"
              dur="2s"
              repeatCount="indefinite"
            />
          )}
        </polygon>
        <g clipPath="url(#hexClip)">
          <motion.path
            d="M14 18 L24 12 L34 18 L34 30 L24 36 L14 30 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-current"
            initial={animated ? { pathLength: 0 } : {}}
            animate={animated ? { pathLength: 1 } : {}}
            transition={{ duration: 1.5, ease: "easeInOut" }}
          />
          <motion.circle
            cx="24"
            cy="24"
            r="4"
            fill="currentColor"
            className="text-current"
            initial={animated ? { scale: 0 } : {}}
            animate={animated ? { scale: 1 } : {}}
            transition={{ delay: 0.8, type: "spring", stiffness: 300 }}
          />
          <motion.line
            x1="24"
            y1="20"
            x2="24"
            y2="12"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-current"
            initial={animated ? { pathLength: 0 } : {}}
            animate={animated ? { pathLength: 1 } : {}}
            transition={{ delay: 1, duration: 0.5 }}
          />
          <motion.line
            x1="28"
            y1="26"
            x2="34"
            y2="30"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-current"
            initial={animated ? { pathLength: 0 } : {}}
            animate={animated ? { pathLength: 1 } : {}}
            transition={{ delay: 1.2, duration: 0.5 }}
          />
          <motion.line
            x1="20"
            y1="26"
            x2="14"
            y2="30"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-current"
            initial={animated ? { pathLength: 0 } : {}}
            animate={animated ? { pathLength: 1 } : {}}
            transition={{ delay: 1.4, duration: 0.5 }}
          />
        </g>
      </svg>
      <span
        className="font-bold tracking-tight text-current"
        style={{ fontSize: size * 0.55 }}
      >
        Exotic
      </span>
    </motion.div>
  );
}

export function ExoticIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <polygon
        points="24,2 44,14 44,34 24,46 4,34 4,14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <path
        d="M14 18 L24 12 L34 18 L34 30 L24 36 L14 30 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="24" cy="24" r="4" fill="currentColor" />
      <line x1="24" y1="20" x2="24" y2="12" stroke="currentColor" strokeWidth="1.5" />
      <line x1="28" y1="26" x2="34" y2="30" stroke="currentColor" strokeWidth="1.5" />
      <line x1="20" y1="26" x2="14" y2="30" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
