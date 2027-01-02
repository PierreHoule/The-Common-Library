# How the library works

For whoever wants to change it, or use a part of it elsewhere. How to use it as a visitor is in `README.md`.

## Two halves

| | Where | Made with |
|---|---|---|
| **The service** finds pages in Common Crawl, keeps the catalogue, and answers the room | `commonlibrary` | Python 3.11, FastAPI, SQLite, ONNX Runtime |
| **The room** draws the house and everything in it | `web/src` | TypeScript, Three.js, Vite |

They talk over HTTP on this computer only (`/api/…`, port 8765). The service also has a plain page at `/plain` that does without the room (`commonlibrary/web`).

`start.cmd` makes the Python environment, builds the room into `web/dist`, and starts the service. By hand:

    py -3.11 -m venv .venv
    .venv\Scripts\python -m pip install -r requirements.txt
    npm --prefix web ci
    npm --prefix web run build
    .venv\Scripts\python -m commonlibrary.service

The build also works out the shapes of house and garden and keeps them in `.cache/shapes` (about 95 MB).

**Other systems.** It was only ever run on Windows. `onnxruntime-directml` in `requirements.txt` exists for Windows only; elsewhere put `onnxruntime` in its place. Nothing else is known to stand in the way, but nobody has tried.

**The graphics card.** It was made on an RTX 2060 Super with 8 GB, where most views take 7 to 17 ms at 2560 by 1440. The room uses a little over 1 GB of graphics memory. For slower cards there is "picture quality" under Settings.

## From the crawl to a book

1. **Find the address.** `index.py` has three ways: the crawl's sorted address lists (CDX files), its columnar index (Parquet), and Common Crawl's lookup server.
2. **Fetch the record.** `record.py` asks for just those bytes of the archive file that hold the page, and checks them.
3. **Read it.** `extract.py` turns HTML into plain blocks of text and links. `pdf.py` reads PDF files in a process of its own, with a time limit.
4. **Put it in the catalogue.** `catalogue.py` keeps the text in SQLite, with an index of its words. `embed.py` gives each volume a vector for its meaning, and `classify.py` guesses its topic and its kind of text.
5. **Shelve it.** `books.ts` turns the catalogue into rows of books, the same way every time. The thickness of a spine follows the length of the text.

Searching (`search.py`) merges words and meaning. The models understand several languages, so a French question can find an English page.

**Orders** (`orders.py`, `jobs.py`, `works.py`) are planned and estimated first, and fetch nothing until they are signed. A book and the note that it is done are written in one transaction, so an order can be broken off at any moment and taken up again.
Everything slow happens one thing at a time, in the one thread of `works.py`.

## Rules worth keeping

- **Be polite to Common Crawl.** `net.py` keeps every request under 3 a second, slows down when refused, and stops when refused again. At about 11 a second the server blocked us. Please leave that as it is.
- **Pages are strangers.** Their text only ever reaches the screen as plain text (`textContent`), never as markup. The room may load nothing from outside, which the security policy in `service.py` enforces. Links in a page go through the library.
- **Page text never decides anything.** With a language model turned on, one call plans and another speaks. The planner never sees page text, and the service checks whatever it proposes. The speaker sees page text, and can do nothing (`librarian.py`, `mind.py`).
- **Two steps** for whatever downloads, deletes or changes many volumes: first what it would do, then a signature (`workrooms.py`). Changes by hand can be undone (`curation.py`).
- **Room on the drive.** Nothing is written that would leave less than 2 GB free on the drive with the books, and a warning comes when there is room for less than 10 GB more. To keep the library small, set `LIMIT` in `storage.py`, for example to `12 * GB`.

## The Closed Stacks

The building is the crawl's own columnar index: its 300 files are the floors, the row groups in them the aisles, the rows the books. So a place is three numbers, and nothing has to be stored for it but the limits of each aisle (`stacks.py`).
When somebody comes near a bay, the service reads just the piece of the remote file that names its books (`parquet.py`).

All the arithmetic of the building is in `deep.ts`. `below.ts` draws only what is near the visitor, and makes it anew from its place each time. The painted sky with the largest sites is in `sky.py` and `sky.ts`.

## The house

Everything is made by code: the walls, the furniture, the plants, the androids, the textures and the paintings. There are no picture files to edit, and only one file of models from elsewhere: the six ancient portraits in the villa, which are scans of plaster casts (`web/public/light/casts.bin`, see [CREDITS.md](CREDITS.md)). Besides them, `web/public/light` holds what was calculated in advance: the light, and the other bronzes of the villa.

Most files begin with a few lines that say what they are for. Each part of the house follows the same pattern:

| Part | Its measures | What stands in it | Its surfaces, and what is painted |
|---|---|---|---|
| Rotunda | `plan.ts` | `room.ts` | `shaders.ts`, `signs.ts` |
| Ring, sun room, terrace | `ring.ts` | `shell.ts` (outside), `wings.ts` (inside), `instruments.ts` | `outshade.ts`, `stained.ts`, `skypaint.ts`, `stars.ts` |
| Turret of the lost libraries | `ring.ts`, `climb.ts` | `frieze.ts` | `friezepaint.ts`, `outshade.ts` |
| Turret with the painted garden | `ring.ts`, `climb.ts` | `grove.ts` | `grove.ts`, `grovepaint.ts` |
| Turret of the Alphabet line | `ring.ts`, `climb.ts` | `metro.ts` | `metro.ts`, `metropaint.ts`, `letters.ts` |
| Turret with the red thread | `ring.ts`, `climb.ts` | `filing.ts` | `filing.ts`, `filingpaint.ts` |
| Lobby | `ring.ts` | `lobby.ts`, `vault.ts`, `model.ts`, `keepsakes.ts` | `carpet.ts`, `keeppaint.ts`, `trades.ts` (windows) |
| Winter garden | `cabinetplan.ts` | `cabinet.ts`, `greenery.ts`, `ivy.ts`, `pondlife.ts`, `tank.ts` | `wintershade.ts`, `glasswork.ts` |
| Villa of the Papyri | `villaplan.ts` | `villa.ts`, `villalife.ts`, `sculpt.ts` | `villashade.ts`, `villapaint.ts` |
| Sorting Hall | `sortingplan.ts` | `sorting.ts`, `den.ts`, `fittings.ts` | `sortshade.ts`, `sortpaint.ts` |
| Lift's machine room | `liftplan.ts` | `machine.ts`, `engine.ts` | `engineshade.ts`, `enginepaint.ts` |
| Observatory | `observatoryplan.ts`, `foretell.ts` (moon and eclipses) | `observatory.ts`, `starlife.ts` (what moves), `eyepiece.ts` | `starshade.ts`, `starpaint.ts` |
| Closed Stacks | `deep.ts` | `deepbuild.ts`, `below.ts` | `deepshade.ts` |
| Garden and lake | `ring.ts` | `land.ts`, `garden.ts`, `flora.ts`, `herbs.ts`, `grounds.ts` | `outshade.ts` |
| Round the observatory | `hillgarden.ts` | `garden.ts`, `waymarks.ts` | `land.ts`, `waymarks.ts` |
| Maze | `forkplan.ts` | `maze.ts` | `maze.ts` |
| Memorial to Lost Books | `ring.ts` | `grounds.ts`, `lostbooks.ts` | `lostbooks.ts` |
| Teleportals | `portalplan.ts` | `portals.ts` | `portals.ts` |

`main.ts` joins it all. `stage.ts` holds what every part shares, and `build.ts` the small tools that shapes are made with. The files with measures are plain arithmetic without drawing, so they are tested without a browser.

**When the page opens,** the letters on the spines and the stained glass are drawn in two threads (`ahead.ts`, `letterer.ts`), and what cannot be seen from the Rotunda is left for later: `rest` in `main.ts` lists it, and `catchUp` does one small step of it before a picture, once the graphics card is done with the last. Whatever you add that only shows in another room belongs there too.

**Finished shapes.** Working out every corner of house and garden takes about seven seconds, so it is done while the room is built (`bake/shapes.ts`) and the page reads the result from one file, `shapes.gz`. A builder takes part if it is wrapped in `kept("a name", ...)`, see `shapes.ts`. It must come out the same every time and may hold only numbers, words, lists, parts and geometries. What is added to the building itself goes into `house.ts`. The file is made again by itself when anything in `web/src` has changed. If it is missing or does not belong to the page, the page builds everything itself and says so in the console.

**Moving about.** `walk.ts` says where one can stand in the Rotunda and `ring.ts` where in the ring and the garden. `visitor.ts` moves the visitor, `route.ts` and `trek.ts` find ways, `ways.ts` holds the stairs, `lift.ts` the lift. `zoom.ts` has the steps of the wheel's lens. Whatever is drawn more simply from afar measures its distance times `uLens`, so that a long lens shows as much detail as walking up.

**Light.** Lamps and hours of the day are in `light.ts`. The sun and the lamps are added while drawing. The light that bounces from wall to wall is calculated in advance (`web/bake`). After moving walls or lamps:

    npm --prefix web run bake
    npm --prefix web run build

To do only the observatory, run `node bake/stars.ts 768` in the folder `web`. Files with new names are only found after the library has been started again.

**Androids.** `automaton.ts` is the body they share and `mover.ts` how they get about. `librarian.ts` is Liberace at the desk, `staff.ts` Aquinas and Catalina. What they do when nobody needs them is there too (`hobby`, `rest` and `Meeting`); a real order always comes first. `service.ts` decides when they come to a visitor: for the bell on their counter, for somebody who stands before it for ten seconds, or on the spot for a click nearby. A new habit only has to ask it whether the android is wanted. What they say is in `speech.ts` and `lines.ts`, in English and French. What the librarian understands is in `librarian.py`.

**Paths for the camera.** A file in `paths` says where the eye is and what it looks at, at a few moments. `filmplan.ts` draws a smooth line through them, `film.ts` moves the eye along it by a clock of its own, and `player.ts` has the bar and the keys. This is all it takes:

    {
      "about": "Over the lake to the front door.",
      "hour": "dusk",
      "seconds": 20,
      "seed": 1,
      "eye":  [[0, -96, 2.2, 10], [12, -60, 5, 3], [20, -46, 1.7, 0]],
      "look": [[0, -40, 6, 0], [20, -36, 2, 0]],
      "fov":  [[0, 50], [20, 62]]
    }

Each list begins with the second, then come the metres: east of the middle of the Rotunda, above its floor, and south. `look` is the place the eye looks at. Instead of it, `turn` can say which way it looks, in degrees: round from east by south, and up. `fov` is the height of the view in degrees. The hour is `morning`, `overcast`, `dusk` or `night`, `seed` stands for everything that is left to chance, and `"portals": false` puts the teleportals away. The other things a path can say are described at `Shot` in `filmplan.ts`. `sketch.ts` makes such a file out of what a visitor did, and keeps as few moments as it can.

**What a film needs.** The same files let the room be filmed picture by picture, together with `sheet.ts` and `eruption.ts`. The library does not use those two otherwise. The scripts that steered the camera and cut the film are not part of this repository.

## Where to change what

| To change | Look in |
|---|---|
| which pages the first collection has | `seeds.yaml` |
| the crawl that is used | "Crawls" at the registrar's counter; the first one is `CRAWL` in `commonlibrary/__init__.py` |
| how large the library may grow | `LIMIT` in `commonlibrary/storage.py` |
| which sites count as adult | `commonlibrary/restricted.py` |
| the hours, the lamps, the sun | `web/src/light.ts`, then bake |
| the plants and flower beds | `web/src/garden.ts`, `species.ts` |
| the words of the androids | `web/src/speech.ts`, `lines.ts` |
| what stands in the niches, and its words | `web/src/keepsakes.ts` (lobby), `instruments.ts` (sun room) |
| the pictures, stations and cards in the turrets, and their words | `web/src/frieze.ts`, `grove.ts`, `metro.ts`, `filing.ts` |
| the signs and words in the observatory | `web/src/starask.ts`, `starpaint.ts` |
| the signs on the observatory's hill | `web/src/waymarks.ts` |
| the tales in the maze | `web/src/forkplan.ts` |
| where the teleportals stand and what they are called | `web/src/portalplan.ts` |
| what the camera paths show | the files in `paths` |
| how strong the lamps are, and their colours in the garden | `web/src/light.ts` |

## Trying things out

The page has an object `room` for trials. In the browser's console, for example: `room.view("lobby")`, `room.place([x, y, z], yaw)`, `room.film`. `scripts/look.py` photographs the named places and measures speed, and `scripts/drive.py` clicks, types and photographs.

To keep a trial away from your own books, give it another folder and port in PowerShell. The folder must exist:

    $env:COMMON_LIBRARY_DATA = "C:\some\empty\folder"
    .venv\Scripts\python -m commonlibrary.service --port 8790

Tests that need no graphics take about two minutes:

    npm --prefix web test
    npm --prefix web run check
    .venv\Scripts\python -m pytest -q --ignore-glob="*_room.py" --ignore=tests/test_browser.py --ignore=tests/test_reading.py

The others open the room in Edge or Chrome and take about 20 minutes. `tests/fakecrawl.py` is a small made-up crawl, so that orders can be tried without the network.
