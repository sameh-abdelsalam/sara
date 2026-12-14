# Dr. Sara Elwakil website

Static site (`index.html`, `gallery/`), control panel (`/admin`), and three Vercel functions (`api/`). No build step.

- **Content:** Supabase table `content`, one row per section. `content.json` is the starting content and the fallback.
- **Visitors never reach Supabase:** Vercel keeps the content for 1 minute and uploaded photos for a year.
- **Daily job:** `api/keepalive.js` reads Supabase so the free project is not paused.

## Setup
1. Supabase: run `supabase/schema.sql` in the SQL Editor.
2. Supabase, Authentication: turn off new sign-ups, add Sara's user, then run the last line of `schema.sql` with her email.
3. Put the project URL and the **publishable** key in `supabase/config.json`. Both are public values; never put the secret key there.
4. Vercel: import this repository. Framework "Other", no build command.

Test: `node tests/api.cjs`
