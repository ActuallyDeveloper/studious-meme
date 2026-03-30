# Technical Context: Exotic Social Media Platform

## Technology Stack

| Technology | Version | Purpose |
|---|---|---|
| Next.js | 16.x | React framework with App Router |
| React | 19.x | UI library |
| TypeScript | 5.9.x | Type-safe JavaScript |
| Tailwind CSS | 4.x | Utility-first CSS |
| Framer Motion | Latest | Animations and transitions |
| Supabase | Latest | Backend (Auth, DB, Storage, Realtime) |
| Zustand | Latest | Client state management |
| OpenRouter | API | AI model access |
| Bun | Latest | Package manager & runtime |

## Commands

```bash
bun install        # Install dependencies
bun dev            # Start dev server
bun build          # Production build (use: npx next build)
bun lint           # Run ESLint
bun typecheck      # Run TypeScript type checking
```

## Environment Variables

Required in `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_OPENROUTER_API_KEY=your-openrouter-key
```

## Database

Complete schema in `supabase-schema.sql`:
- 15+ tables with RLS policies
- Triggers for count updates (followers, likes, comments, etc.)
- Indexes for performance
- Realtime publication enabled for key tables
- Run in Supabase SQL Editor to set up

## Key Production Dependencies

```json
{
  "@supabase/supabase-js": "Supabase client",
  "framer-motion": "Animations",
  "zustand": "State management",
  "date-fns": "Date formatting",
  "lucide-react": "Additional icons"
}
```
