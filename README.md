# The Common Library

[![The library by night, seen from across the lake](pictures/lake-by-night.jpg)](https://www.youtube.com/watch?v=SDj5RgPHDu8)

**[Watch the film on YouTube](https://www.youtube.com/watch?v=SDj5RgPHDu8)** (12 minutes)

A library to walk in, whose books are pages of the web. Every book on its shelves is a real page from the December 2026 crawl of [Common Crawl](https://commoncrawl.org/).
Take one down and you can read it. Below the house lie the Closed Stacks: the whole crawl, 2.36 billion pages on 300 floors, every one at a place that can be walked to.

It runs on your own computer, in the browser. The house, the garden and everything in them are drawn by code, except for six ancient portraits in the villa, which are scans of plaster casts: see [CREDITS.md](CREDITS.md).

Designed and built by Claude Opus 5.6, an AI model by Anthropic, for and with Pierre-Normand.

| | |
|---|---|
| ![The lobby, a vaulted hall](pictures/lobby.jpg) **The lobby**, with a model of the house and the General Catalogue | ![The Rotunda](pictures/rotunda.jpg) **The Rotunda**, the reading room under the dome |
| ![The winter garden](pictures/winter-garden.jpg) **The winter garden**, where every page has a butterfly | ![The Villa of the Papyri](pictures/villa.jpg) **The Villa of the Papyri**, where every page is a scroll |
| ![The Sorting Hall](pictures/sorting-hall.jpg) **The Sorting Hall**, where new pages are ordered | ![The lift's machine room](pictures/lift-works.jpg) **The lift's machine room** |

![An aisle of the Closed Stacks](pictures/closed-stacks.jpg)

## The film

[A film of twelve minutes](https://www.youtube.com/watch?v=SDj5RgPHDu8) leads through the whole library, from the flight over the lake to the bottom of the stacks. Claude tells the story. The library filmed itself, picture by picture, by a clock of its own. The pictures on this page are taken from it.

The voices are Gemini 3.8 Flash TTS by Google. The music and the sound effects were made with OpenAI's Codex. At the piano: Pierre-Normand, with the Siciliano by J. S. Bach, BWV 1031, arranged by Wilhelm Kempff. The film, its sound and the scripts that cut it are not in this repository.

## What you need to know first

- **The books are not in the repository, only the code.** A new library starts with empty shelves. Before the first order, fetch the models by which books are found and sorted into subjects (about 500 MB, once, after the first start; the second line takes a few minutes), in PowerShell:

      .venv\Scripts\python -m scripts.get_models
      .venv\Scripts\python -m commonlibrary.classify

  "Ordering new pages" and "The catalogue" below say how to fill the shelves then. The Closed Stacks need no books, only a plan of about 40 MB, which the library offers to draw up.
- It was made and tested on one Windows computer, with a graphics card of 8 GB. `start.cmd` is for Windows.
- The pages belong to those who wrote them. The library fetches them from Common Crawl for reading, and publishes nothing.

[HOW-IT-WORKS.md](HOW-IT-WORKS.md) is for whoever wants to change the library or use a part of it: how it is put together, and where to change what.

The code is under the MIT licence: see [LICENSE](LICENSE). That holds for the library, not for the pages it fetches.

## Start

Double-click `start.cmd`, or in PowerShell:

    .\start.cmd

It needs Python 3.11, and Node.js 24 for the room. Without Node.js it opens on the plain catalogue instead.
The first start installs packages and works out the shapes of the building, which takes about ten seconds and 95 MB; the first lookup downloads a 113 MB index map.
The library opens at <http://127.0.0.1:8765/>. The plain catalogue is at `/plain`: type words to search it, or an address to fetch that page. Press Ctrl+C in its window to close it.

## The reference librarian

Press L, or click the librarian or the bell on the desk. Ask in your own words, for example:

- "Do you have anything on the origin of moral feelings?", then "bring me the second one", "where is it?" or "more like the first"
- "Guidez-moi vers le troisième", "de quoi parle ce livre ?", "rangez-le"
- "Surprise me", "how many books about Hume?", "what would lemonde.fr cost?", "move the second to Religion"

They fetch a book from its shelf and lay it on the lectern. You can walk about meanwhile, or press "Send the lift instead".
"Show me the camera paths" and "record a path" are for flying through the library without steering: see "Paths for the camera".
Moving a book to another subject waits for a button, and can be undone. The book then changes shelves within a few seconds.
An estimate for a site downloads nothing. From there the librarian sends you on to the registrar.

### With a language model (optional)

The librarian works without one. With one, they understand looser requests and add a remark or a summary in their own words.
Start KoboldCpp or another server with an OpenAI-compatible address, then turn it on under Settings, "The librarian's language model".
The usual address is `http://127.0.0.1:5001/v1`. If the server needs a key, set `COMMON_LIBRARY_LLM_KEY` before starting the library.
The model receives your words and, for remarks and summaries, titles and excerpts of the pages concerned. If the address is not on this computer, those leave it.

## Reading in the room

Press C or click a card cabinet, and type a question, some words or an address. Each card offers three things:

- **Bring it to the lectern**: the lift delivers the book and it opens by itself.
- **Guide me**: small lamps light the way.
- **Take me there**: you are moved to its shelf.

While reading, turn pages with the arrows or by clicking a page. Links are underlined, and clicking one orders that page. The bar
below the book has text size, search, bookmarks, notes, details of the copy and a flat view, where text can be selected.
Scroll to look closer. Esc puts the book back.

A PDF in the Selected Collection opens as its own pages. One from the Cabinet, or reached through a link, shows its text first,
and its pages only if you ask. Under About you can keep a PDF, so that it is not cleared from the 1 GB cache.

Click the lectern to see your bookmarks, notes and what you read lately, or to forget that history. All of it stays on this computer.

## Ordering new pages

Press O, or go through the south doors into the Sorting Hall and ring for Aquinas, the registrar. Under "New order":

1. Say what you want: a site or part of one, a list of addresses, a search of the index, pages at random, or newer editions of what you hold.
2. "What does the crawl have?" then "Read the index". This is a small download, stated beforehand. You see how many pages the crawl holds, in which
   languages, how many PDFs are cut short, and whether the site turned the crawler away.
3. Choose which of them, how many at most, and the collection they go to. A new collection can be made on the spot.
4. "Ask for a quote" gives the number of books, the download, the disk space, the time and the rule by which they are chosen.
5. Sign it. Nothing is fetched before that. You can go on reading, and need not stay in the hall.
6. Aquinas fetches the books on a cart from the hatch. Look them over if you like, then press "Shelve them".

An order can be stopped and taken up again, and it survives closing the library. "Only when I have left the library" makes it wait until the page has been closed
for about 45 seconds; the program in its window has to stay open. A download over 1 GB needs a second tick, and an order for which the drive has no room is refused: 2 GB always stay free on it. The books can lie on another drive: "Upkeep", "Move the data".

"Crawls" shows whether a newer crawl is out, and fetches its map if you ask.

## Putting the catalogue right

Press B, or ring for Catalina, the cataloguer. "Find" lists volumes by words, place, collection, topic, kind, language or site. Tick some, or all of them, and write a slip: correct the
topic or the kind of text, move them to a collection, send them to the Cellar, or withdraw them. The slip says how many volumes it is about, and nothing happens until you sign.
Everything can be undone under "Bin and log", until you empty the bin. "Collections" makes and renames your own. "Doubles" shows pairs that say nearly the same.

When a page is held in more than one edition, About (while reading) lists the others and compares them.

## The Closed Stacks

Walk through the arch opposite the Selected Collection and into the lift on the right, or press K.

The building is the crawl's own index. Each of its 300 files is a floor, each part of a file an aisle, and the pages stand on the shelves in the order of
their addresses, read from the end of the site's name: all of a country's sites together, and all of a site's pages. Six aisles of 10 km leave each floor.
A white sticker on each plate says how far it is to the last book; beyond it the shelves are empty. Spines are blank until you come near. Then the entries for that bay are read (about 1 MB from Common Crawl), and each bears its address.

- **Find a place** takes any address, and says where it stands or where it would stand. It also takes a place as it is written on a card, such as `151-2-40000`:
  floor, aisle, volume. "Take me there" rides and walks you to it. "Walk there", at the lower right in an aisle, walks to it or to the last book, and can be skipped. "Any volume" picks one of the 2.36 billion by chance.
- **Take it with you**, on the card of a volume or of any book in the library: you carry it, one at a time. Click the lectern to read it, or press "Send it back".
- **The lift** goes to any floor, or to where a domain begins. The whole ride can be skipped with the button at the lower right. It also comes by itself when you walk up to it. Iron stairs join the floors at the corners.
- Click a spine to see its card, and "Read" to have it fetched and opened upstairs. When you put it back, a slip offers to take you down again.
- The card of a book in the library has "Its place in the stacks".
- **The sky** over the first floor is painted. Each star is one of the 1,500 largest sites of the crawl, and the sites of one ending, such as .org, make up a constellation. Point at a star to read which site it is.

A volume whose address matches the filter for adult sites keeps its place, but its spine says only that it is restricted, and it cannot be opened. The filter judges addresses, not contents, and is not perfect.

Before the first visit the library needs a plan of the building. If yours has none, the panel offers to draw it up: about 40 MB, once for each crawl.

## Upkeep

Press U, or click the gauge. It shows what takes up space, rebuilds the indexes, makes and restores back-ups, and moves the library's data to another folder or drive.
Back-ups are kept in `data/backups`. Copy one elsewhere now and then: a back-up on the same disk does not help if that disk fails.

## The room

The wheel is a lens, on foot and in the drone: three steps in, up to three times nearer, and three steps out, five on a screen that is not very wide. So are + and −, and 0 goes back to the plain view. Through it one sees
as much detail as from that much closer. P saves a picture of what is in view, without the buttons, in the folder `screenshots`. With the picture quality on High it is as large as on the screen, otherwise smaller.
Over an open book, and from the bench before the aquarium, the wheel goes closer to the page or to the fish instead.
Walk with W, A, S, D or the up and down arrows. Turn by dragging or with the left and right arrows. Click the floor to go
there, or a book to see its card. To use a stair, walk up to it and keep walking, or click it; let go to stop. Look down at a low shelf from close by and you
bend down to read it (X does so by hand). H, or the button at the lower right, walks you back to the start.
The lift goes up to the sun room and down to the Closed Stacks. A stair also leads from the gallery to the sun room, over the arch across from the lift. The front door is in the west wing. It opens by itself, and so do the doors of the turrets. Click a bench or a reading desk to sit down, and walk on to get up. From the bench before the aquarium, the wheel zooms and dragging looks from another side.
A drone stands on the terrace, over the lobby. Click it to get in. W, A, S and D fly where you look, the up and down arrows rise and sink, and Shift goes faster. Let go and it glides to rest. It keeps clear of walls, trees and water by itself. Click an empty landing pad, on the terrace or in the garden, to call it there.
F switches its headlights, which one sees at dusk and at night, and V hides the drone itself, with its shadow, for a clear view. Both count only while you sit in it.
Press H to land on the nearest pad, and H again to get out. It can also land on level lawn, and it stays where you leave it.
All four wings are finished. The lobby is in the west. Its shelves hold the General Catalogue: 1,577 volumes, one for each aisle of the Closed Stacks. Click one to see which sites it lists and to go down to them.
In its niches stand twelve ways to write something down, from a clay tablet to the first web page, and six of its windows show trades that made, spread and kept the written word. In the sun room, twelve niches hold instruments for reading the sky. Click any of them to hear about it. The turret between the lobby and the villa tells of great libraries and how they were lost, picture by picture up its stairs.
The other three turrets are worlds of their own. From the villa to the winter garden one climbs through a painted garden, with plants from nine old books round a laurel tree. From the winter garden to the Sorting Hall one rides the Alphabet line, an underground station whose map shows which script came from which: press a button on the board by the door, and the way to that script lights up. From the Sorting Hall to the lobby a red thread runs up a wall of catalogue drawers, from Ariadne to the crawlers of the web. Here, too, click whatever you want to hear about.
The Cabinet of the Ordinary Web, in the east, is a winter garden. Every page of the library has a butterfly there: click one to see its page. The seed cabinet has a drawer for each language, and the slice of the great tree a ring for each crawl. A small bridge crosses the lily pool; click it to stand on it and watch the koi. Point at a plant from close by to see its name, and click for more.
Click the aquarium in the bay window to feed the fish. It is filled about twelve seconds after opening.
The Villa of the Papyri, in the north, is a Roman house after the one at Herculaneum whose library Vesuvius buried. It holds the Selected Collection. Every page is a scroll in its cabinets, or in the basket by the couches: click one to see its page. The coloured tags tell the sites apart. Ancient portraits stand among the columns: click one to read who it is.
The ten largest sites are the islands of the sea in the floor, and the ships' routes follow the links between their pages. Click an island to read of its trade, an emblem in the frieze for a page on that thinker, or the machine by the west door to see where the planets stand today.
The Sorting Hall, in the south, is where new pages come in, after the great post offices and binderies. Aquinas the registrar has the counter on the east side, Catalina the cataloguer the long table on the west side. The round sorting table in the bay names eight of the subjects by which new pages are shelved.
Books on the rail under the roof and messages in the glass tubes move only while real work is under way. When nobody needs them, the two androids find something to do. They come to their counters when you ring the bell there or stand in front of it for ten seconds, and a click on one of them nearby opens its menu on the spot. An arch leads to their room, where each has an alcove to rest in at night, Liberace too. There is a bench there to sit on.
The door marked "Lift maintenance" leads to the lift's machine room. Click a place on the telegraph to send the real lift there, and watch the wheel, the ropes and the long scale follow it. It comes back when you walk up to it.
The observatory stands on a low hill in the north-east of the garden. Its path begins at the turret with the painted garden. The floor of the hall is a map of the universe: the earth is the pillar in the middle, and every ring is much farther out than the one before, up to the oldest light on the wall.
Four things there can be tried. On the eclipse machine, click the board to go on to the next eclipse or back to the one before. Round the black hole, switch off the glowing gas to see only how light bends. Watch a star fall in on itself, behind a horizon or in the open. And on Norton's dome, set a direction and a time: the ball starts by itself, and no law of Newton's is broken.
The stair in the tower leads up to the dome. Choose from the list on the desk what the telescope shall look at, and the dome turns with it. When it stands still, click the telescope to look through. By day it throws the sun's picture on a card, and the last line of the list waits for the night.
The flowers round the hill grow in the shape of our galaxy, which shows best from the drone, and a sign marks where we are in it. By the walls is a white garden that glows at night.
In the east park is a maze of forking paths, after a story by Jorge Luis Borges. Nobody can go wrong in it. The words on the ground make a tale, and at each of four forks it goes on differently, so there are sixteen. The table in the middle writes out the one you walked and remembers which ones you know.
The round temple by the lake is a memorial to lost books: a column with eight sides, on which hang open books of stone whose pages are blank.
Six teleportals save long walks: round stone rings by the front door, on the terrace, before the observatory, by the temple, on the far shore of the lake and before the maze. Each shows the place it leads to. Walk through it, or click it. To go elsewhere, click a line on the board beside it. In the Rotunda, a round window in the floor before the desk leads to all six: click a name in its brass rim.
What is kept off the shelves (adult content and spam) is listed in the Cellar's ledger on Catalina's table.
Settings holds the hour (morning, overcast, dusk or night), picture quality, mouse capture,
walking speed, reduced motion, and whether the teleportals are shown. They are remembered, except for the hour: every visit begins in the morning.

The code is in `web`. Its indirect light is calculated in advance: after changing the room or its lamps, run

    npm --prefix web run bake

It takes about five minutes and rewrites `web/public/light`, with the bronzes of the villa. With the library open, these photograph the named viewpoints into
`reports/room` and measure speed:

    .venv\Scripts\python -m scripts.look
    .venv\Scripts\python -m scripts.look --time
    .venv\Scripts\python -m scripts.look --walk

The Closed Stacks need no light calculated in advance. These photograph them, and wander in them for half an hour to see whether memory grows:

    .venv\Scripts\python -m scripts.deeps
    .venv\Scripts\python -m scripts.wander --minutes 30

## Paths for the camera

Ask the librarian for the camera paths, and press "Play" on one of them. The library then flies you along it, in this very window, until you press Escape. You stand again where you stood. Move the mouse for the bar with its buttons.

| Key | |
|---|---|
| Space | halt, and go on |
| left and right arrow | 5 seconds back or on, with Shift 1 second |
| Home | from the beginning |
| F | the whole screen, and back |
| P | save a picture |
| Escape | leave |

R records a path of your own, while you walk, take the lift or fly the drone, and R again ends it. Then you can give it a name and write down what it should show. A path has no cut in it, so one that leads through a teleportal or down to the Closed Stacks becomes two, one after the other.

Each path is a small text file in the folder `paths`, with places and times, which you can also write or change by hand. `HOW-IT-WORKS.md` says how. New files are there at once, without a restart.

## The catalogue

The first collection was made from the command line. New pages are better ordered inside the library. `seeds.yaml` says which pages these collect; close the library before running them:

    .venv\Scripts\python -m scripts.get_models
    .venv\Scripts\python -m commonlibrary.classify
    .venv\Scripts\python -m commonlibrary.acquire plan
    .venv\Scripts\python -m commonlibrary.acquire run
    .venv\Scripts\python -m commonlibrary.acquire index

The first two fetch the embedding model and train the classifier, once. `plan` shows an estimate and fetches
no pages. `run` can be interrupted and repeated; `status` shows progress.

## Other commands

Look up a page without the browser:

    .venv\Scripts\python -m commonlibrary.lookup https://plato.stanford.edu/entries/aristotle/

Show storage use, or move the data directory (close the library first; Upkeep does the same from inside):

    .venv\Scripts\python -m commonlibrary.storage
    .venv\Scripts\python -m commonlibrary.storage move E:\CommonLibrary

Report what the crawl holds for a site:

    .venv\Scripts\python -m scripts.coverage erudit.org

## Checks

    .venv\Scripts\python -m pytest -q
    .venv\Scripts\python -m scripts.phase0_check static
    npm --prefix web test
    npm --prefix web run check

The browser tests need Edge or Chrome.
