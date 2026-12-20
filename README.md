# Between Us ♡

A mobile-first private two-person messaging starter built with Next.js + Supabase.

## Included
- Username/password sign-up and sign-in (username is mapped to a private synthetic email).
- Realtime text messages, edit/delete own messages, and message history.
- Private file uploads for images/video/general files.
- Pink mobile-first interface and navigation.
- Mini Games page with XO, question cards and emoji puzzle.
- Random Memory (starter/local state), Our Song link, Calendar, Wishlist, drawing canvas.

## Important honesty note
This is a runnable starter, not a finished WhatsApp replacement. Real deployment requires your own Supabase project and the setup below. Several social features (push notifications, presence/last seen, audio recording, shared live drawing, shared calendar/wishlist/memories, sticker maker and read receipts) are not yet wired to a shared backend. The starter labels the drawing and memory behavior honestly rather than pretending it syncs between devices.

## Setup
1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. Create two accounts from `/login`. For easy private username-based signup, turn off email confirmation in Supabase Auth settings. The synthetic `@betweenus.app` address is only an auth identifier; it is not a real email.
4. Copy `.env.example` to `.env.local` and fill in the Project URL and anon key from Supabase Project Settings > API.
5. In Supabase SQL Editor, find both account IDs in Authentication > Users and add them:
   ```sql
   insert into public.allowed_users(user_id)
   values ('FIRST_USER_UUID'), ('SECOND_USER_UUID');
   ```
6. Enable Realtime for the `messages` table if the SQL publication statement did not enable it.
7. Install and run:
   ```bash
   npm install
   npm run dev
   ```
8. Deploy to Vercel and add the same environment variables.

## Security
- Never put the Supabase service-role key in frontend code.
- The `allowed_users` table is the allowlist. Only the two IDs inserted by the project owner can read/send messages.
- Keep the storage bucket private.
- Username-only synthetic emails are convenient for a private pair but do not support password recovery by email. Add a verified recovery method before relying on this for important data.
- Do not use public signup links after adding the two intended accounts; disable signups or remove public access once both accounts exist.

## Current limitations / next implementation steps
- Add a server-side invite flow and close public signup after both accounts are registered.
- Add message read receipts, typing indicator, online/last-seen presence.
- Add browser push notifications (requires HTTPS and notification permission).
- Add audio recording, sticker upload/creation, and emoji picker.
- Move memories, calendar events, wishlist and song link into RLS-protected shared tables.
- Build realtime shared drawing using Supabase Realtime Broadcast.
- Implement random-memory from shared database records.
