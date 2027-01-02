# The carved heads

Six philosophers stood in the Villa of the Papyri until 2 January 2027: Epicurus, Plato, Zeno, Thales, Parmenides and Epictetus. Claude made them from formulas alone, without a model or a picture. Scans of ancient portraits stand in their places now (`CREDITS.md`). This folder keeps what made the first ones, as one keeps a negative.

- `sculpt.ts` is the whole workshop as it was. `SAGES` says how the six differ: the skull, the brow, the nose, the lids, the beard, the turn of the head. `philosopher` builds a head from that.
- `carve.ts` carves them anew: `node "carved heads/carve.ts" heads.bin`, from `web`.
- `back.patch` takes the villa back to them: their eyes of bone and stone, their plinths, names and places.

To see them in the library again, for a while, from the main folder:

    git apply -3 "web/carved heads/back.patch"
    cd web
    node bake/bronzes.ts
    npm run build

Then close the library and start it again. `git checkout HEAD -- web/src web/test web/public/light` and another `npm run build` bring the scans back. With other changes in those files, commit these first. The last version with the carved heads is the commit `ab0e07e` in the private repository (tag `carved-heads`) and `3cebf4f` in the public one.
