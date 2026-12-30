# Thomas Zwinger: the elevator

My portfolio is an elevator. You stand in the cab, turn the brass lever to a floor, and the doors open on a web page. Every floor is a different kind of data site about one part of my work: agent harnesses, SDLC orchestrators and software factories.

**Live:** https://zwingthomas.github.io/portfolio3js/

## The floors

| Stop | Name | Built as | What is there |
|---|---|---|---|
| R | Roof | Journal | Posts on technology and philosophy, under a sky that maps what they steer by |
| 9 | Contact | API reference | One endpoint that reaches me, with a working "try it" form, and the site's public metrics |
| 8 | Archive | Lab notebook | What I built before 2026 |
| 7 | Track Record | Two sites over one record | Roles, results, skills and recommendations: as a story in plain words, or as tables you can query |
| 6 | Elevator11 | Research brief | The company: reinforcement learning data for specialist domains |
| 5 | Seventy7Seventy7 | Rate card | The business: a venue keeps its website and pays 77.77% of what it paid before |
| 4 | DSTBH | Lineage graph | A harness that makes harnesses, one for every site it looks after |
| 3 | Traxii | Model card | An autonomous multi-agent engineering harness, the app it builds, and a form to ask for a test build |
| 2 | Software Factories | Run tracker | The method: seed prompt, seed package, gate, loop, over a backdrop of the ground a run descends |
| L | Lobby | Catalog | Who I am, a short introduction, and a searchable index of the building |
| B | Machine Room | Control room | Live readings from the running page, a working model of the hoist, and how the site is built |

Every floor opens on a figure of its own drawn in three.js, and something to do with it.

A floor is built to be skimmed first and explored after. It opens with the one thing a visitor should leave with, in that floor's own voice, and beside it a small moving cue, made from the floor's own material, that leads into its demo. Further down, most floors have a short hands-on lesson for someone new to the subject: how an API request works (Contact), what a gate does in an agent loop (the guided first run on Software Factories), what one cycle of a loop is and why the check at its end is not left to the agent (Traxii), what a harness is and what it means for one to make another (DSTBH), how a question becomes a query (Track Record), how a site moves to a new host without changing (Seventy7Seventy7), how a sliding window recovers a lost segment (Archive), the reward landscape and the dispatch game (Elevator11), three things to try on the hoist (Machine Room). Each lesson says it is the simple version and points to the deeper work on the same floor.

Track Record is two sites over the same rows. `#/record` offers the choice; `#/record/story` answers an interviewer's questions in plain words, every figure the result of a real query, with a link to the SQL behind each; `#/record/console` is the SQL console (`#/record/console/<query>` for a saved query, and the older `#/record/<query>` still opens it). After a query has run, Display beside the results opens the same rows as a designed sheet: figures first, grouped under the employer, roles as a timeline, recommendations as quotations, and nothing that the query did not return. A switch in the bar changes sides at any time; nothing about the choice is stored.

The stops are in `src/building/floors.js`. Each one also names a floor that is not next to it and says why a visitor would go there; that ride is offered at the foot of every floor beside "up" and "down", and the directory draws all of them as a map of the building.

### The express service

The résumé desk is not a floor and nothing in the building links to it. It has to be found: whirl the lever four full turns inside two seconds, all one way, without easing off. Dragging the lever round and round does it, and so does scrolling hard over the cab. On a keyboard, ten quick presses of one arrow key do the same. A casual scroll, or one or two hard flicks, will not (the rule is in `src/building/spin.js`, with tests beside it).

The desk holds six versions of one résumé, each ordered for a kind of role, with a job-description matcher that runs in the browser and a PDF of each version. A direct address such as `#/resume/sre` still opens it.

## Getting around

- When the cab first appears, on every load, the lever takes one turn of the wheel by itself, the roller reads through every floor, and the doors open on the Lobby. Nothing is remembered between visits, so there is no cookie and no "first time" to track. A hand on the lever, or a floor chosen, takes over at once.
- Turn the lever by dragging it, scrolling over the cab, pressing the arrow keys, or pressing a floor's key (`B`, `L`, `2` to `9`, `R`). A small mark under the wheel shows the gesture, a mouse with its wheel turning or a fingertip drawn upward, until the first floor is chosen.
- A ride can be felt. The cab leans a few pixels as the car sets off, ticks as each floor goes by, and runs on a touch past level as it lands, all laid over the ride without adding to it. A phone that can vibrate (Chrome and Firefox on Android; Safari on an iPhone cannot) adds a tick for each notch of the lever under a finger, a nudge on setting off and a soft double knock on landing. Where vibration is missing, not yet allowed or switched off, nothing happens and nothing is reported; with reduced motion on, the cab neither leans nor vibrates.
- The doors open on a live preview of the floor. Step in by clicking or tapping the open doorway, or by pressing Enter. The brass roller under the clock names the floor the lever points at; press it for the directory of all of them.
- On a floor, the dock at the bottom of the window goes back to the cab or to any other floor. It tucks away while you read down the page and returns when you scroll up.
- Keep scrolling past the end of a floor and the page shrinks back into the cab, which closes round it. Stop short and it settles back. The doors stay open on the page as it was left (a note on the Roof stays that note), and stepping back in returns to it. Scroll back up straight away and you walk back in; scroll on down and the lever turns, so a visitor can scroll from floor to floor. Only the visitor's own scrolling does this: when a page moves itself (a link that jumps to a section near its end), the cab stays out of it. However the room was left, stepping back in puts the page exactly where it stood.
- A click or tap during a ride finishes the ride.
- On a phone: draw a finger up or down the cab to turn the lever (up is the next floor up, about a thumb's width to a notch), tap a mark on the lever's wheel (the press goes to the nearest mark), drag the lever, or tap the roller for the directory. On a floor, the dock's floor menu scrolls if the screen is short. Held on its side, a phone keeps every page clear of its camera housing.
- A floor prints whole: "Save as PDF" on any floor gives the full page in its own colors, not the part the window shows.
- If a floor's page or a figure fails to arrive (a dropped connection), it is asked for again by itself; a floor that still cannot load says so, with a button to try again.
- Every place has an address: `#/traxii/docs`, `#/archive`, `#/roof/what-a-loop-is-for`, and so on. Back and forward work.
- Several floors have something to play: run a factory, alone or with its guided first run (2), try to break an agent loop (3), add a site (4), work out a venue's bill and follow an address through a move (5), dispatch an elevator against a published grader (6), solve a query (7), drop a packet from a sliding window (8), send a rehearsed request and a real one (9), send the hoist to a stop and open the old arcade (B).

## Run it

```bash
npm ci --legacy-peer-deps
npm run dev
```

Node 20 or later. `--legacy-peer-deps` is needed because the arcade's 3D libraries have not caught up with React 19.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build into `dist/`, then the site's own metrics (below) |
| `npm run metrics` | Writes the metrics again and copies them into `public/`, so the dev server serves them |
| `npm run lint` | ESLint over the repository |
| `npm run resumes` | Prints the six résumés to `public/resumes/*.pdf` with headless Chrome (Node 22 or later) |
| `npm run rug` | Renders the cab's floor mat to `src/building/assets/` with headless Chrome (Node 22 or later) |
| `node --test $(find src scripts -name '*.test.mjs')` | Every test in the repository |
| `node --test src/building/__tests__/*.test.mjs` | Tests for the lift and its greeting turn, the feel of a ride, haptics, scroll-back, the camera, the clock, the directory's crossings and the express-service rule |
| `node --test src/floors/record/__tests__/*.test.mjs` | Tests for the Track Record's SQL engine, saved queries, result cells and impact rows, its addresses, what a Display sheet may show, and that the story's figures come from the engine |
| `node --test src/shared/__tests__/*.test.mjs src/content/__tests__/*.test.mjs` | Tests for the Markdown reader, the journal, the feed and metrics helpers, and the email check |
| `node --test src/resume/__tests__/*.test.mjs` | Tests for the résumé desk's job-description matcher |
| `node --test $(find src/floors -name '*.test.mjs')` | Each floor's own tests: its simulations, games, arithmetic, figures and lessons (a lesson's sentences are checked against what its simulation actually does) |
| `./scripts/build-guard.sh check` | Build and lint together; exit code 0 means both passed |

The contact form sends through EmailJS. Copy `.env.example` to `.env` and fill in the three `VITE_CONTACT_*` values. On the dev server the form is a dry run and delivers nothing.

### Résumé PDFs

`npm run resumes` opens each version at the résumé desk in headless Chrome and prints it with the site's own print stylesheet, so the PDFs match what the Print button gives a visitor. Commit the PDFs; the deploy workflow does not regenerate them.

The public PDFs carry links only. For a copy with a phone number and an email address on it:

```bash
RESUME_PHONE="…" RESUME_EMAIL="…" npm run resumes -- --private
```

That writes to `private-resumes/`, which git ignores.

### The floor mat

The mat in the cab is not a photograph. `scripts/rug/render.js` path marches it in a fragment shader, 64 times over with the camera and the lamp nudged a little each time, and averages the passes. What it marches:

- a slab with a rolled edge that does not lie quite flat: a low ripple runs through it, its sides waver by a few millimetres, and one near corner has curled up off the floor
- a pile of separate tufts marched as a volume, so the silhouette is fuzz and not a line; the tufts gather into clumps a centimetre or two across, which is what gives plush its tooth from across a room
- a nap map that says which way each tuft leans: brushed one way as it was laid, stroked another way here and there by a hand, pressed down where someone stood
- yarn that shines along its own length, so pile lying away from the eye reads light and pile lying towards it reads dark; the gold is a more lustrous yarn than the wool and glints on the door side of each letter
- light that has to find its way down between the tufts, from a lamp that pools on the door side of the middle and lets the corners fall away
- the woven design: `thomas` over `zwinger`, a gold border and two laurel sprigs, with the pile carved low round the gold
- a twisted rope, a fringe of loose cords knotted in fours (no two knots lying alike), and the shadow on the floor, nearly black where the rope touches it

It is rendered from the cab's own vanishing point and under the cab's own lamp, so it sits in the photograph without being warped.

`npm run rug` saves the frame as one WebP with a transparent background (2272 × 536 pixels, about 270 KB, under a minute on an Apple M1 Pro); commit it, because the deploy workflow does not render it. Every screen gets that one picture: there is no smaller copy. `--proof file.png` also saves a copy on a flat floor, `--design file.png` draws only the woven design for checking the lettering, and `--passes 6 --scale 2` renders a quick draft. The name on the mat uses the Iowan Old Style typeface that ships with macOS, so render it on a Mac.

### Public metrics

Every build measures itself and publishes the result beside `index.html` (`scripts/build-metrics.mjs`):

| Address | What it is |
|---|---|
| `metrics.json` | The build (commit, time), every floor's weight, the bundle by kind, lines of source by folder, the test run, the journal, and a history of the last sixty deploys |
| `metrics.prom`, `metrics.txt` | The same numbers in the Prometheus text format (the `.txt` copy is the one a static host serves as plain text) |
| `feed.xml` | An Atom feed with one entry per journal post and one per build |

Nothing in them is typed in by hand, and they change only when the site is deployed. The history is carried forward from the copy already published: a deploy reads it (three tries), and `npm run deploy` does the same as the workflow. A build from a tree with uncommitted changes is labelled `-dirty`. The Contact floor documents them as endpoints anyone can poll or subscribe to; the Machine Room reads them, beside readings it takes from the visitor's own browser, which never leave it.

### The journal

A post is one Markdown file in `src/content/journal/`, named `YYYY-MM-DD-slug.md`, with a little front matter. `npm run post -- "A title for the note"` starts one with today's date:

```text
---
title: What a loop is for
date: 2026-12-28
summary: One sentence for the list and the feed.
tags: [harnesses, loops, philosophy]
steers: [fisher-why-k]
---
```

Add the file and push: the Roof gives it a line in the log, a star in the sky and a page at `#/roof/<slug>`, and the feed picks it up. Pictures go in `src/content/journal/media/` and are written `![what it shows](media/name-1200x800.webp "Caption")`; the size in the file name is optional and reserves the picture's space. The Markdown reader (`shared/markdown.js`) handles headings, lists, quotes, code, pictures, rules and footnotes; raw HTML in a post is shown as text. A link to a heading in the same note (`[above](#the-gate)`) jumps to it, and a link to another note's file (`[earlier](2026-12-28-what-a-loop-is-for.md)`) goes to that note.

`steers` is optional and names entries in `src/content/journal/steering.js`, the shelf of other people's work the journal steers by. An entry is an author, a title, a year, one neutral sentence and, where there is a page worth sending someone to, a link out (to an archived copy where the original has gone or changed hands). Nothing of the works themselves is kept in this repository.

### The clock

The clock on the cab wall is 24 clocks. The hour it shows picks the style: a luminous diver at midnight, a star disc with the real phase of the Moon at 1 AM, white enamel at 6, champagne and gold at noon, a pocket watch at 4 PM, a skeleton movement at 5, black onyx at 11 PM. On the hour it turns over on the wall and comes round as the next. It keeps Central time, which is mine. `?clock=N` in the address (0 to 23, before the `#`) shows any one of them.

The styles are a table in `src/building/clockStyles.js`, built from a kit: cases and glass (`clockParts.js`), the movement (`clockMovement.js`), hands (`clockHands.js`), dials and applied markers (`clockFace.js`), and dial artwork drawn once on canvases (`clockDial.js`). Nothing on a dial is for show. Subdials run real seconds, the regulator's small hand is the real hour, the Moon is at its real phase and the stars on the 1 AM dial are the ones that never set over Minnesota (`clockSky.js`, `clockStars.js`, from the Yale Bright Star Catalogue). Where the movement shows, its going train turns at real ratios, the escape wheel is let through six times a second and the balance swings three times a second, so the seconds hand steps the way a mechanical one does.

The plain face underneath is what shows before the clock loads, while a browser has taken its drawing away, and all there is in a browser without WebGL. Tests: `node --test src/building/__tests__/clock.test.mjs`.

## How it is put together

```text
src/
  building/   the cab: lift state machine, camera geometry, lever, doors, clock, dock, directory
  floors/     one folder per floor, each a lazily loaded page with its own stylesheet and font
  resume/     the résumé desk, the printable sheet and the job-description matcher
  content/    the facts more than one page needs: profile, roles, results, résumé text,
              the journal's posts, and the gallery of real screenshots and icons
  shared/     routing, charts, tabs, code blocks, Markdown, the floor shell, the mail helper
  shared/stage/  the 3D stage every figure is drawn on, and its shader kit
  arcade/     the previous site's 3D arcade, kept as an exhibit in the Machine Room
scripts/      build guard, metrics, résumé PDFs, the floor mat renderer
.claude/skills/impeccable/  a vetted, guidance-only copy of the Impeccable design skill
```

- **The cab** is one photograph drawn at full resolution, with a rendered mat on its floor. `building/lift.js` is a goal-seeking state machine for the doors, the camera and travel; `building/geometry.js` works out where the doorway is so the floor behind it can be shown at the right size.
- **The feel of a ride** is `building/ride.js`, a pure function of when the car set off, passed a floor and landed, read on every frame and written to the cab and the room as a `translate` of a few pixels; `building/haptics.js` asks the phone for the matching ticks. Neither is ever waited on, and the lift's own timings (`DURATION` in `lift.js`) are untouched.
- **A floor** is an ordinary page laid out at the full width of the window. From the cab you see it scaled into the doorway; stepping in removes the scale. On a screen wider than 1440 pixels the doorway frames only the middle 1440 of the page, so a floor is as readable through the doors on a big monitor as on a laptop (`DOOR_FRAME` in `building/geometry.js`; a floor can ask for a different slice with `door` in `floors.js`). No scrollbar shows through the doors: where a browser gives the page's bar a track of its own, that track is left behind the door jamb, and bars inside the page are drawn clear. A visit downloads only the floors it stops at.
- **Scrolling out of a floor** is `building/pullback.js`. The room sits inside a second scroller with a stretch of empty runway under it; when a page is at its end, a new scroll is handed to that runway by the browser. Its position is read as how far back the visitor has pulled, given to the lift as a camera position, and discarded the moment the lift takes over, so leftover momentum cannot move anything. A floor is told it has been left only once the cab has closed, and keeps the address it had, so nothing on the page changes during the walk back. To keep that walk at full frame rate, neither side is drawn again on the way: the cab keeps the one picture of itself it has when you stand in it (in a room it stands behind the page instead of being hidden), and a page near its end keeps its picture too, so the browser only has to scale them.
- **Routing** is the address hash, in `shared/route.js`. Floors never use `<a href="#…">` for their own navigation; they call `open`, `ride` and `recall` from `useBuilding()`.
- **Charts** are plain SVG and HTML in `shared/charts.jsx`. Each has a table view of the same numbers, and anything simulated says so on the figure.
- **3D figures** are raw three.js on a shared stage, `shared/stage/Stage.jsx`. A floor hands it a scene module (`scene.js`), which is downloaded with three.js only after the page itself has rendered. A stage draws at the screen's full pixel density on a transparent canvas, runs only while its floor is on show and the canvas is on screen, and holds one still frame when the visitor has asked for reduced motion. `shared/stage/kit.js` has the dot and line materials, the noise and the helpers the figures share.
- **Light on a dark floor** has one recipe, `GLOW_BLEND` in the kit, and every figure that glows takes it from there. A browser lays a canvas over the page as color already multiplied by its alpha, so a pixel may not be brighter than its own alpha; one that is gets added to the page by some browsers and dropped by others (Chromium on an Apple GPU draws nothing at all). The recipe writes light in the form the browser expects, so black adds nothing and hides nothing, and the figure is the same everywhere. A test reads every scene and fails if one mixes its own.
- **The Factories backdrop** is the one figure that is not in its page. `floors/factory/Backdrop.jsx` hands a full-room stage to the room itself, behind the page, because a page cannot hold a layer that stays put while it scrolls and fills a room that changes shape on every frame of the walk in and out. Its canvas is made once, for the room as it is from inside, and stretched over the room as the room changes (the stage's `canvas` prop), so the figure draws in CSS pixels and sizes every dot for whatever grain the canvas has under it. `floors/factory/fields.js` says where the fields lie down the page, which are in view, and what each run on them is doing, as plain functions; `backdrop.js` draws what it is told. The page over it is see-through where it has no panel, its panels are smoked glass (`--fx-glass`), and reading that stands straight on the backdrop gets a soft veil of the page's own color.

### Adding a floor

1. Add an entry to `src/building/floors.js`, with an `across` ride to a floor that is not next door. The lever, the directory and its map, the dock, the landing at the foot of every floor, the lobby catalog and the metrics all read from it.
2. Create `src/floors/<name>/<Name>.jsx` with a default export wrapped in `FloorShell`.
3. Keep to the room rules: do not size anything from the room's height, do not use `position: fixed`, do not set `overscroll-behavior` on the page or capture its wheel and touch events, and run timers only while `useBuilding().active` is true. The first screen has to work at doorway size as well as full size: that is what a visitor sees when the doors open. Keep it within the middle 1440 pixels of the page at every width.
4. For a 3D figure, add a `scene.js` beside the page and mount it with `<Stage load={() => import('./scene.js')} />`. Read the floor's colors from its CSS custom properties with the stage's `color()` helper, and give the figure a `still` time that makes a good single frame. The stage calls the figure's `resize(size)` when the pixel density changes as well as when the size does (a window dragged to another screen), so set anything measured in device pixels there; and if the figure keeps a picture it rendered for itself, give it a `restore()` to render it again after the browser has taken the graphics context away and handed back a new one. A material that adds light spreads `GLOW_BLEND` from the kit and nothing else for its blend.

### Design passes

Each floor was reviewed with the Impeccable design skill (critique, audit, polish). The copy in `.claude/skills/impeccable/` is its written guidance only: the launcher, engine, hooks, scripts and network features it ships with were left out, and `VETTED.md` there lists what was removed and why.

## Deploying

A push to `main` runs `.github/workflows/deployment.yml`, which builds the site and publishes `dist/` to GitHub Pages. `vite.config.js` sets the base path to `/portfolio3js/`.

## Before this

This repository was a three.js tutorial portfolio, and then a 3D arcade built by an unattended agent loop (`PROMPT.md`, `ralph-watchdog.sh`, `scripts/build-guard.sh`). The loop's files are still here and the arcade still runs: it is the exhibit in the Machine Room, which also tells the story of that build. The cab itself comes from the first version of the Elevator11 site.

## License

MIT, as before.
