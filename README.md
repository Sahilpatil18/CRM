# CRM

React + Vite + Tailwind CRM frontend.

## Setup

```bash
git clone https://github.com/Sahilpatil18/CRM.git
cd CRM
npm install
cp .env.example .env      # on Windows: copy .env.example .env
npm run dev
```

## Branches

| Branch    | Who     | Purpose                                  |
|-----------|---------|------------------------------------------|
| `main`    | Lead    | Final, reviewed code. No direct pushes.  |
| `sharayu` | Sharayu | Sharayu's working branch                 |
| `riddhi`  | Riddhi  | Riddhi's working branch                  |

## Daily workflow

```bash
# one time: switch to your branch
git checkout sharayu            # or: git checkout riddhi

# every day before you start
git pull origin main            # bring in the latest merged code

# after your work
git add .
git commit -m "Short description of what you did"
git push origin sharayu         # or: git push origin riddhi
```

When a piece of work is done, open a **Pull Request** on GitHub from your branch into `main`. It is merged after review.

## Rules

- Never push directly to `main`.
- Never commit `.env`, `node_modules/` or `dist/`.
- Pull `main` into your branch daily to avoid big conflicts.
- Write clear commit messages (e.g. `Add status filter to leads list`, not `changes`).
- If you need to change shared files (`App.jsx`, `Sidebar.jsx`, layouts, contexts, `tailwind.config.js`), tell the team first.
