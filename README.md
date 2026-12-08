# Arena × Roblox Studio Bridge

> Made with love & dedication by **Z3tr** (Zaatar)

Chat with Arena AI and deploy Luau scripts directly to Roblox Studio.

---

## 🚀 Deploy to Vercel + Neon (Free)

### Step 1 — Create Database on Neon.tech

1. Go to [neon.tech](https://neon.tech) → Sign up with GitHub
2. Click **Create Project** → give it any name
3. After it's created, click **Connection string** → copy the URL
   - It looks like: `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`
4. **Save this URL** — you'll need it in Step 3

---

### Step 2 — Upload to GitHub

1. Go to [github.com](https://github.com) → Sign up / Login
2. Click **New repository** → name it `arena-roblox-bridge` → **Create**
3. Upload all project files (drag and drop in the GitHub interface)
   - ⚠️ **DO NOT upload** the `.env` file (it has your local database password)
   - Upload everything else including `.env.example`

---

### Step 3 — Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) → **Sign up with GitHub**
2. Click **Add New... → Project**
3. Find your `arena-roblox-bridge` repository → click **Import**
4. In the settings page **before clicking Deploy**:

   **A) Set Build Command:**
   - Open **Build and Output Settings**
   - Change **Build Command** to:
     ```
     npx drizzle-kit push && next build
     ```

   **B) Add Environment Variable:**
   - Open **Environment Variables**
   - Add this:
     - **Name:** `DATABASE_URL`
     - **Value:** *(paste the Neon URL from Step 1)*
   - Click **Add**

5. Click **Deploy** → wait ~1 minute

6. Vercel gives you a URL like `https://arena-roblox-bridge.vercel.app` ✅

---

## 🔌 Connect Roblox Studio

1. Open your deployed website
2. Sign in with your **Arena API Key** (get it from [platform.arena.ai/keys](https://platform.arena.ai/keys))
3. In the sidebar → click your username area → **Download Plugin .lua**
4. In Roblox Studio → Plugins tab → Manage Plugins → Plugins Folder
5. Put the downloaded `arena-bridge.lua` file in that folder
6. Restart Studio → click **Arena Bridge** in the toolbar
7. The server URL and API key are already pre-filled → click **Connect**
8. Green dot = connected ✅

Now just chat in the website and your Luau scripts appear in Studio automatically!

---

## 🛠️ Local Development

```bash
# 1. Install dependencies
npm install

# 2. Create .env file
cp .env.example .env
# Edit .env and add your DATABASE_URL

# 3. Push database schema
npx drizzle-kit push

# 4. Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)
