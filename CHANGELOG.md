# ConTalk — Changelog & Implementation History

This document tracks all issues diagnosed & fixed, architecture updates, and new features implemented across ConTalk.

---

## [Unreleased / Latest Updates] — November 2026

### 🚀 New Features & Implementations

#### 1. 3-Step Safety & Verification Gate
- **Age Confirmation (18+)**: Legal compliance gate protecting against minor chat liability.
- **Mutual Consent & Guidelines Agreement**: Binding agreement against harassment, hate speech, non-consensual recording, and spam.
- **Google reCAPTCHA v2 Checkbox ("Are you human?")**:
  - Replaced custom captcha with official Google reCAPTCHA v2 checkbox.
  - Automatically matches dark and light theme styles.
  - Full mobile responsiveness with scale scaling (`scale-[0.92] sm:scale-100`) and horizontal scroll containment so the 304px Google iframe never overflows narrow viewports.
  - **Dual-Environment Architecture**:
    - **Localhost / 127.0.0.1**: Automatically falls back to Google's official v2 Test Key (`6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI`) to prevent `"Localhost is not in the list of supported domains for this site key"` errors during development.
    - **Production (`contalk.vercel.app`)**: Uses the live registered reCAPTCHA site key and secret key.
    - **Server-Side Token Verification**: [`app/api/auth/recaptcha/route.js`](file:///Users/macos/Desktop/projects/contalk/app/api/auth/recaptcha/route.js) and [`lib/recaptcha.js`](file:///Users/macos/Desktop/projects/contalk/lib/recaptcha.js) verify tokens with Google's `siteverify` endpoint and gracefully validate both live and local test pairs.
- **Modal Viewport Protection**: Added `max-h-[92vh] overflow-y-auto` to [`components/VerificationModal.js`](file:///Users/macos/Desktop/projects/contalk/components/VerificationModal.js) so the gate scrolls smoothly on short mobile screens.

#### 2. Real-Time Notification System Expansion
- **Feed Reply Notifications**: When a user replies to a take on the public feed, the author receives an instant chime + in-app notification badge linking straight to `/feed#post-ID`.
- **Feed Like Notifications**: Authors are notified when someone likes their take.
- **Room `@mentions`**: In any group lounge (`#tech`, `#confessions`, `#gaming`, `#music`, `#general`), typing `@Username` or `@Anon-XXXX` sends an instant notification to the mentioned user linking to `/rooms?room=X`.
- **Celebratory Random Match Alert**:
  - Two-stage celebratory audio chime when transitioning from queue search to match.
  - Desktop alert if the browser tab is minimized or in the background (`Notification.requestPermission()`).
  - In-app toast banner with 1-tap `Go to match →` button.
- **Visual Notification Badges & Contextual Toasts**:
  - Distinct colored badges in the notification center: `DM` (Indigo), `REPLY` (Emerald), `MENTION` (Amber), `MATCH` (Cyan), `LIKE` (Rose).
  - Toast banners automatically change action button text (`View take →`, `Open room →`, `Go to match →`, `Open chat →`).

#### 3. Brand Identity & Vector Logo Redesign
- **Vector Logo Mark ([`components/ConTalkLogo.js`](file:///Users/macos/Desktop/projects/contalk/components/ConTalkLogo.js))**:
  - Replaced legacy text/emoji logos with an interlocking geometric speech-bubble mark with primary indigo-violet vessel and cyan-mint dialogue accent.
  - Dynamic cutout stroke matching active theme (`#0C0D18` in dark mode, `#FFFFFF` in light mode).
  - Updated [`app/icon.svg`](file:///Users/macos/Desktop/projects/contalk/app/icon.svg) to match branding.
- **Hero & Landing Page Revamp ([`app/page.js`](file:///Users/macos/Desktop/projects/contalk/app/page.js))**:
  - High-impact headline *"Speak your mind. Zero traces attached."*
  - Interactive Persona Capsule with 1-click handle reroll (`Anon-XXXX`).
  - 3 Gradient Action Cards: **Instant 1-on-1** (`card-grad-indigo`), **Themed Group Rooms** (`card-grad-sky`), and **Live Public Stream** (`card-grad-prism`).
  - 3-Pillar Bento: Total Privacy, Zero-Latency Chat, Split Personas.

#### 4. Icon Standardization with `lucide-react`
- Installed and standardized on `lucide-react`.
- Replaced all emojis and Unicode characters across navigation, chat headers, user lists, room cards, random chat controls, and modals with crisp, scalable vector icons.
- Created [`components/RoomIcon.js`](file:///Users/macos/Desktop/projects/contalk/components/RoomIcon.js) providing semantic room icons with backward compatibility.

#### 5. Admin Portal Completion, Multi-Admin Team & Accountability Audit
- **Complete Admin Dashboard ([`app/admin/page.js`](file:///Users/macos/Desktop/projects/contalk/app/admin/page.js))**:
  - Live statistics: Online Users, Pending Reports, Active Bans, Total Posts.
  - **Reports Queue**: View reporter vs target, report reason, context, 1-click **"Ban Target"** shortcut, and 1-click **"Resolve"** button.
  - **User Bans Management**: Ban any user or anonymous handle with a custom reason; view active bans list with 1-click **"Unban"**.
  - **Public Feed Takes Moderation**: View all recent community takes with author, avatar, snippet, and 1-click **"Delete Take"** button ([`app/api/admin/posts/route.js`](file:///Users/macos/Desktop/projects/contalk/app/api/admin/posts/route.js)).
  - **Chat Lounges Management**: View all default and custom rooms with room icon, member count, and delete action for custom lounges.
  - **Multi-Admin Team Management ([`app/api/admin/admins/route.js`](file:///Users/macos/Desktop/projects/contalk/app/api/admin/admins/route.js))**:
    - Create distinct named admin accounts (e.g., `@dave`, `@sarah`) with roles (`admin`, `superadmin`).
    - Stored directly in the database (Upstash Redis or local store) with salted bcrypt password hashes.
    - Delete/revoke admin accounts with self-deletion guards.
  - **Accountability Audit Trail ([`app/api/admin/audit/route.js`](file:///Users/macos/Desktop/projects/contalk/app/api/admin/audit/route.js))**:
    - Every admin action (`BAN_USER`, `UNBAN_USER`, `RESOLVE_REPORT`, `DELETE_POST`, `DELETE_ROOM`, `CREATE_ADMIN`, `LOGIN`) is logged with the admin's exact username, timestamp, target, and context.
    - Live searchable/scrollable audit trail rendered in the admin dashboard so you know who did what and when.
  - **Authentication & Security ([`lib/adminAuth.js`](file:///Users/macos/Desktop/projects/contalk/lib/adminAuth.js))**:
    - Sign in with **Username + Password** on `/admin/login`.
    - Protected by 8-hour HttpOnly JWT cookies (`ct_admin_token`) containing admin identity and role.
    - Backward-compatible initial login: username `admin` + password `admin`.

#### 8. Interactive Mouse-Reactive Neural Chat Network Canvas
- Created [`components/InteractiveChatNetwork.js`](file:///Users/macos/Desktop/projects/contalk/components/InteractiveChatNetwork.js):
  - A 60fps HTML5 canvas rendering floating conversation nodes and pulse connection links.
  - **Dynamic Mouse & Touch Interactivity**: Nodes gravitate toward the cursor, connect with luminous accent beams, pulse in size, and project an ambient light ripple following user movements.
  - Seamlessly adapts colors and glow intensities to active Light & Dark themes.
  - Zero heavy external libraries: pure native HTML5 Canvas + `requestAnimationFrame` with automatic resize cleanup.
- Integrated into the home hero card on [`app/page.js`](file:///Users/macos/Desktop/projects/contalk/app/page.js) with backdrop blurs and centered ConTalk branding.
- Created [`lib/personaGenerator.js`](file:///Users/macos/Desktop/projects/contalk/lib/personaGenerator.js):
  - Generates rich, mixed anonymous personas combining curated adjectives (`Neon`, `Cosmic`, `Shadow`, `Velvet`, `Lunar`, `Electric`, `Silent`) and nouns (`Fox`, `Panda`, `Otter`, `Owl`, `Cipher`, `Ghost`, `Phantom`, `Blaze`, `Vortex`) with a compact numerical suffix (e.g., `NeonFox-42`, `CosmicPanda-19`, `ShadowCipher-88`).
  - Stored and executed directly in-code with zero external API dependencies or network latency.
  - Automatically pairs each handle with a matching vector avatar DP (`fox`, `cat`, `panda`, `alien`, `robot`, `ghost`, `astro`, `owl`, `cloud`, etc.).
- **1-Tap Persona Reroll Tool (`rerollAnonPersona`)**:
  - Added a 🎲 dice button in the sidebar identity card ([`components/WorkspaceShell.js`](file:///Users/macos/Desktop/projects/contalk/components/WorkspaceShell.js)).
  - Guests can reroll both their handle and avatar DP with one click anytime they want a fresh identity.
  - Instantly syncs across localStorage, cookies, and server session routes (`/api/session`).
- Created [`lib/rateLimit.js`](file:///Users/macos/Desktop/projects/contalk/lib/rateLimit.js) providing fixed-window rate limiting.
- Atomic `INCR` + `EXPIRE` via Upstash Redis with local JSON store fallback.
- Client IP resolution supporting `cf-connecting-ip`, `x-real-ip`, and `x-forwarded-for`.
- **Guest vs. Registered Member Tiered Permissions**:
  - **Custom Room Creation Gate**: Guests can freely browse and participate in any public lounge, but creating permanent custom chat lounges now requires an authenticated account ([`app/api/rooms/route.js`](file:///Users/macos/Desktop/projects/contalk/app/api/rooms/route.js) + [`app/rooms/page.js`](file:///Users/macos/Desktop/projects/contalk/app/rooms/page.js)).
  - **Feed Anti-Bot Cooldown**: Anonymous visitors are throttled to 1 post per 2 minutes, while registered users post at full speed (10/min) with a 1-tap sign-up nudge to remove delays.
  - **Guest Chat Retention Nudge**: In 1-on-1 DMs (`/browse`), anonymous visitors receive an alert banner reminding them that chats will be lost on tab close, with a direct link to register and save their conversations.

---

### 🛠️ Issues Diagnosed & Fixed

| Issue | Root Cause | Fix Applied |
| :--- | :--- | :--- |
| **"Broken CSS" / 404 on `layout.css`** | Running `next build` wiped `.next` artifacts while `next dev` was running in the background. Webpack lost cache pack references, returning 404 on `app/layout.css` and rendering raw unstyled HTML. | Purged stale `.next` directory, killed orphaned dev processes on port 3000, and cleanly restarted dev server. Verified `layout.css` returns `200 OK` (48KB). |
| **reCAPTCHA "Localhost is not in the list of supported domains"** | Live reCAPTCHA site key only had production domains registered in Google Admin Console; Google blocked rendering on `localhost:3000`. | Added automatic localhost detection in [`components/GoogleRecaptcha.js`](file:///Users/macos/Desktop/projects/contalk/components/GoogleRecaptcha.js) to switch to Google's official test key on localhost while preserving the live key on Vercel. Updated backend verification to support both. |
| **Google reCAPTCHA Frame Mobile Overflow** | Google's v2 checkbox iframe has a hardcoded min-width of 304px, causing horizontal overflow in narrow mobile viewports (<350px). | Wrapped in responsive container with `overflow-x-auto` and mobile scaling (`scale-[0.92] sm:scale-100`). |
| **Modal Viewport Clipping on Mobile** | Tall verification modal was clipped on small mobile screens in landscape or short viewports. | Added `max-h-[92vh] overflow-y-auto` and `my-auto` centering in [`components/VerificationModal.js`](file:///Users/macos/Desktop/projects/contalk/components/VerificationModal.js). |
| **Git Divergent Branches Error** | Remote GitHub repository had commit `d68e769` while local working branch was ahead. | Rebased local commits cleanly onto remote (`git pull --rebase origin main`) and pushed up to `main`. |
| **iOS Safari Auto-Zoom on Input Focus** | Mobile Safari automatically zooms in when tapping input fields with font size < 16px. | Enforced 16px font-size override for all inputs and textareas on screens under 768px in [`app/globals.css`](file:///Users/macos/Desktop/projects/contalk/app/globals.css). |

---

### 🏛️ Backend & Architecture Summary

- **Framework**: Next.js 14 (App Router) + React 18 + Tailwind CSS.
- **Real-Time Layer**: Node.js + Socket.IO server (`server.js`) with HTTP polling fallback (`/api/inbox`, `/api/presence`, `/api/messages`).
- **Database Architecture**: Dual-storage engine via [`lib/db.js`](file:///Users/macos/Desktop/projects/contalk/lib/db.js):
  - **Cloud Production**: Upstash Redis (`@upstash/redis`) when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are present.
  - **Local Development**: File-backed JSON store (`contalk-data.json`) automatically created when Redis credentials are not configured.
- **Safety & Moderation**: Text-only content filter (`lib/moderation.js`) blocking slurs, extreme spam, and link-flooding. No photo or video uploads accepted on the platform.
