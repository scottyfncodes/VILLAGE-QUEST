# Village Quest

One village. A thousand miles of silence. A fox, a fairy, a unicorn and a cat are about to find out why.

A storybook 3D adventure that runs in the browser, on a computer, tablet or phone. The whole world came from the ideas of an eleven-year-old; the original brief is in [`docs/BRIEF.md`](docs/BRIEF.md).

**Play it:** https://villagequest.vercel.app

**The whole story, start to finish:** the Queen's village, the Forgotten Mountains, the Dragon's Cave, the dragon flight, the Mermaid's Lake, and the Whispering Forest, all the way home again.

## Playing

| | Keyboard | Touch |
|---|---|---|
| Move | WASD or arrows | drag on the left |
| Look | drag with the mouse | drag on the right |
| Jump, swim up, pull on the oars | Space | the arrows button |
| Swim down | C or X | the down arrows |
| Ability | F | the hero's button |
| Talk, use | E | the hand button |
| Switch hero | 1 2 3 4 | tap a portrait |
| Journal, pause | J, Esc | top right |

The game saves by itself, in the browser it is played in.

## Working on it

```
npm install
npm run dev        # the game at /, the prop and creature studio at /studio.html (dev only)
npm test           # rules: saves, physics, paths, rails, music files
npm run build      # type check, then dist/
```

End-to-end tests play the story in a real browser. They need the dev server running, and Playwright with Chromium.

```
node tests/e2e/play.mjs village cat       # one region, one hero
SLOW=1 node tests/e2e/play.mjs journey fox  # the whole story on one save, with every pause a player meets
SLOW=1 node tests/e2e/play.mjs village cat  # also looks at every close-up: whoever is talking must have their face in it
node tests/e2e/shell.mjs                  # title, hero choice, journal, pause, save and continue
node tests/e2e/lamps.mjs                  # the lamp garden: flying, glowing, and not being dazzled
```

Handy addresses in development: `/?r=mountains&s=troll&h=cat` starts in a region, at a spot, as a hero. `&f=toll,goat` sets story flags. `&q=low` forces a quality level.

## Where things are

- `src/regions` the places and their stories. `src/game` heroes, physics, saves, races. `src/world` terrain, water, plants, props. `src/core` rendering, light, input, sound. `src/ui` menus, journal, HUD.
- `src/game/lore.ts` every journal entry.
- `public/models` creatures, sculpted by `npm run creatures` (Python, numpy, scikit-image, fast-simplification).
- `public/art` journal paintings. `node tools/art.mjs` photographs the running game, `python3 tools/art.py` paints over it.
- `public/music` the score, written in `tools/music.py` and played through the MuseScore General soundfont (MIT). It all grows from the five notes of the Singing Stones: G D B D G.

There is no game server and no account. Visits are counted by HaveAnApp Pulse (the script in `index.html`): page views only, with no cookies, no names and nothing about how anyone plays. Where the visitor's country allows it, a random id in local storage tells a returning browser from a new one. Do Not Track and Global Privacy Control switch all of it off.

Everything is made for this game except the fonts (Fondamento, Alegreya, Alegreya Sans; SIL Open Font Licence) and three.js (MIT).

by [HaveAnApp](https://haveanapp.com)
