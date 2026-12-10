# Before launch: to-do list

Everything outside the portfolio code that has to happen **before the site goes public**.
Tick things off as you go: `- [ ]` → `- [x]`.

---

## 1. Lunna (do this first: security)

- [ ] **Vercel → lunna → Settings → Environment Variables:** add `GROQ_API_KEY` (no `REACT_APP_`), then delete `REACT_APP_GROQ_API_KEY`
- [ ] **Apply + push the patch** (moves the key to the server; Vercel redeploys by itself):
  ```
  cd ~/Projects
  git clone https://github.com/alinarashid/lunna
  cd lunna && git am ../lunna.patch && git push
  ```
- [ ] **Make a new Groq key** at console.groq.com and delete the old one (it was public in the live site's code), then put the new key in Vercel and redeploy
- [ ] Check that Lunna's chat still answers on lunna-lac.vercel.app
- [ ] Locally, run Lunna with `npx vercel dev` (not `npm start`)
- [ ] *Decide:* a `?demo` mode that opens straight on the dashboard + a wide frame for Lunna in the gallery (right now the frame shows the onboarding chat)

## 2. Aurora

- [ ] **Apply + push the patch** (browser mic + orb-only frame mode):
  ```
  cd ~/Projects
  git clone https://github.com/alinarashid/aurora
  cd aurora && git am ../aurora.patch && git push
  ```
- [ ] Delete 2 old build files left in the portfolio:
  ```
  rm ~/Projects/alina/public/projects/aurora/assets/index-BM6hP3KG.js ~/Projects/alina/public/projects/aurora/assets/index-CTItiNKh.css
  ```
- [ ] *Optional:* if Aurora has a GitHub release, add a "Download for Mac" link to its label

## 3. Bloom

- [ ] **Apply + push the patch** (frame mode that loops the bloom):
  ```
  cd ~/Projects
  git clone https://github.com/alinarashid/bloom
  cd bloom && git am ../bloom.patch && git push
  ```

> After all the patches are pushed, delete the `.patch` files (aurora, bloom, lunna, habibverse) from ~/Projects.

## 4. HabibVerse

- [ ] **Check the team names** in the new README (Saad Abdul Hakim Qureshi, Muhammad Bilal, Muhammad Qasim Khan). The poster says "Bilal Haider": same person?
- [ ] **Apply + push the patch** (README, screenshots, readable scripts):
  ```
  cd ~/Projects
  git clone https://github.com/alinarashid/Final-Year-Project-HabibVerse
  cd Final-Year-Project-HabibVerse && git am ../habibverse.patch && git push
  ```
- [ ] *Optional, only if it turns up:* the full Unity project → gameplay video for the frame

## 4b. Travel Log

- [ ] **Swap the Malaysia photo:** the Kuala Lumpur page uses a stock Unsplash photo, not one of yours. Use your own (it's a journal of *your* trips).
- [ ] **Put it on GitHub:** it's only on your Mac right now (`~/react-travel-log`, not a git repo), so the gallery has no Code link for it.
- [ ] **Bring the frame-mode changes into `~/react-travel-log`** (ask Claude): `?embed` tour mode, and photo/art paths made relative so it works inside the portfolio. Right now those changes only exist in the built copy in `public/projects/travel-log/`.
- [ ] Check you're happy with your travel photos being public on the site

## 4c. LeadMap (needs work before it's showcase-ready)

Right now: a working MVP on your Mac (`~/leads-map-tool`), running on 130 **generated** sample businesses. Not a git repo, not deployed.

- [ ] Decide what makes it showcase-worthy (e.g. real business data instead of the sample set)
- [ ] Put it on GitHub
- [ ] Deploy it on Vercel (it's already set up for it: `vercel.json` + `/api` functions)
- [ ] Then give it a live frame in the gallery (ask Claude)
- [ ] Until then: keep its placeholder frame, or move it to the workbench list

## 4d. Workspace (3D room in the TV, on the `workspace` branch)

- [ ] **More stickers for the TV:** Alina will send more sticker ideas; Claude draws them (`src/workspace/stickers.ts`)
- [ ] Real words for each object's card (`src/workspace/items.ts`), incl. what's on the lilac sticky notes
- [ ] Optional: real photos in the polaroid grid
- [ ] The portal from the hero into the workspace, then merge `workspace` into `main`

## 5. Bugs found while making the gallery replays

- [ ] **EDGAR MCP: the date filter may not work.** Searching with a start date of 2026-01-01 still returned C3.ai's 10-K from 2025-06-23. Check how `start_date` / `end_date` are passed to the SEC.
- [ ] **Toasty: the same topping can be added more than once** (got Lettuce ×3, Au Jus ×2 in testing). Block duplicates, or show "×2".
- [ ] After fixing either one, re-record that project's replay (ask Claude: it records the real app)

## 6. The 3D head

- [ ] Send the designer the brief (new head: follows the cursor, blinks, smiles, works with the see-through oil look)
- [ ] Drop the new model in as `public/models/head.glb`
- [ ] Shrink the head file: the current one is **16 MB**, way too heavy for a website (aim for under 3 MB)

## 7. Gallery content

- [x] Live / replay / slideshow frames done: Bloom, Aurora, Travel Log, Lunna, HabibVerse, EDGAR MCP, Toasty, Accounting Ledger
- [ ] Frames still showing a placeholder letter: **LeadMap** (EventConnect + the unbuilt projects are in the workbench list now)
- [ ] Résumé PDF → `public/`, then set `RESUME` in `src/content/contact.ts`
- [ ] Read every project blurb once more; fix titles, years, links in `src/content/projects.ts`
- [ ] Workbench projects (Taste, Market Symphony, Air): update their status, or hide the unfinished ones

## 8. Portfolio repo housekeeping

- [ ] Run `npm install` in `~/Projects/alina` (the lock file changed)
- [ ] Delete the `stale-…` lock files inside `~/Projects/alina/.git`
- [ ] Commit + push everything:
  ```
  cd ~/Projects/alina
  git add -A
  git commit -m "Gallery: live Bloom, Aurora, Lunna + contact links"
  git push
  ```

## 9. Final check, then go live

- [ ] Test on a phone (hero, terminal intro, gallery list, links)
- [ ] Test in Safari and Chrome
- [ ] Every link works (GitHub, LinkedIn, Medium, email, each project's Live/Code)
- [ ] Deploy on Vercel (import `alinarashid/alina`) and get the link
- [ ] Optional: custom domain
