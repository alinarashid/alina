# Before launch: to-do list

Everything that has to happen **before the site goes on Vercel**, in order.
Tick things off as you go: `- [ ]` → `- [x]`.
(Updated Dec 29, 2026.)

---

## ✅ Already done

- [x] Patches pushed to GitHub: Lunna (key moved to the server), Aurora, Bloom, HabibVerse
- [x] Old Aurora build files removed from the portfolio
- [x] Gallery frames: Bloom, Aurora, Travel Log, Lunna, HabibVerse, EDGAR MCP, Toasty, Accounting Ledger
- [x] Workspace: TV in space, cozy room, stickers, real card text, photo wall, cork board, music, welcome terminal
- [x] "visit my work·space 🚀" button + rocket ride from the gallery
- [x] Loader waits for the whole gallery; no scrolling or swiping until it's done
- [x] "swipe ← to my workspace" hint on the right edge
- [x] Smooth landing: no freeze between the rocket leaving and the stars landing
- [x] Workspace welcome text on the side, TV fully visible
- [x] Workspace placeholder sweep ("coming soon" and leftovers removed)

---

## 1. Must do (the site shouldn't go live without these)

### Security
- [ ] **Lunna's Groq key:** make a new key at console.groq.com, delete the old one (it was public in the old build), and set `GROQ_API_KEY` in Vercel → lunna → Settings → Environment Variables (and remove `REACT_APP_GROQ_API_KEY` if it's still there). Redeploy.
- [ ] Open lunna-lac.vercel.app and check the chat still answers

### Get the code onto GitHub
- [x] Push the workspace branch
- [ ] Merge it into main:
  ```
  git checkout main && git merge workspace && git push
  ```
- [x] `npm run build` finishes with no errors

### Speed (big files)
- [x] **3D head:** compressed from 16 MB to 2.5 MB (same shape, nothing removed)
- [x] **Travel Log:** photos + audio compressed, 37 MB to about 16 MB (rebuilding it from ~/react-travel-log brings the big files back)

### Content
- [ ] **Résumé:** drop the PDF in `public/` and set `RESUME` in `src/content/contact.ts` (right now the Résumé link is empty)
- [x] **LeadMap:** removed from the site
- [ ] **Travel Log:** swap the Kuala Lumpur stock photo for one of yours (or drop that page)
- [ ] **HabibVerse:** confirm the team names on the label/README ("Bilal Haider" on the poster vs "Muhammad Bilal")
- [ ] Read every project blurb, title, year and link once (`src/content/projects.ts`)
- [ ] Workbench (Taste, Market Symphony, Air): update statuses, or hide the unfinished ones (the dates, Dec 14–Jan 3, are passing)

### Sharing basics
- [x] A favicon (simple "A", swap it any time)
- [ ] Add a page description + social preview image (what shows when you paste the link on LinkedIn) (Claude can do this)

### Privacy check
- [ ] You're OK with these being public: travel photos, the photo wall, the hackathon + group photos on the cork board (other people are in them)

---

## 2. Test (before you share the link)

- [x] iPhone simulator (Safari): hero, terminal intro, ride, workspace, tapping things
- [ ] A real phone, on mobile data (the simulator can't show real speed)
- [x] Chrome
- [ ] Safari on the Mac (only iPhone Safari was tested)
- [x] Project links and GitHub links open
- [ ] LinkedIn + Medium: click them yourself (they block automatic checks). Email too. Résumé once it's in
- [x] The rocket ride: gallery button → workspace → monitor click back to the homepage

## 3. Go live

- [ ] vercel.com → Add New → Project → import `alinarashid/alina` (Vite: build `npm run build`, output `dist`, it detects this)
- [ ] Open the Vercel link and run through the test list once more
- [ ] Optional: custom domain

---

## Later (fine after launch)

- [ ] Books on the desk: spine titles + their card
- [ ] Cork board stories (one line per photo)
- [ ] More TV stickers
- [ ] Toasty: block duplicate toppings, then re-record its replay
- [ ] EDGAR MCP: check the date filter, then re-record its replay
- [ ] Lunna `?demo` mode (open straight on the dashboard)
- [ ] Travel Log on GitHub (it's only on your Mac)
- [ ] Workspace: mute button, toggles without the card, phone wording (hints say "scroll" and "click"; on a phone it's pinch and tap)
- [ ] HabibVerse gameplay video, if the Unity project turns up
- [ ] Delete the 4 `.patch` files from ~/Projects (they're pushed now)
