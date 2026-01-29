<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1kk4txozP1WaRg8_tkfPBrIwcNZwEwjam

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create a `.env.local` in the project root with:
   - `GEMINI_API_KEY` – your Gemini API key
   - `VITE_SUPABASE_URL` – your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` – your Supabase anonymous (public) key
3. Run the Supabase migration (see `supabase/migrations/README.md`) to create tables and RLS.
4. Run the app:
   `npm run dev`
