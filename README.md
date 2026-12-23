# One Crossing

A 3D survival sailing game for phone and desktop. Every day brings one new sea, the same for everyone, and one attempt that counts. Carry your cargo from harbour to harbour, or lose it all.

## Play it on your computer

The game loads its files with JavaScript modules, so opening `index.html` directly will not work. Start a small web server in this folder:

```
npx serve
```

Then open the address it prints.

## Put it online

It is a static site with no build step. On Vercel, import this repository, choose "Other" as the framework, and leave the build command and output folder empty.

## Controls

| | Phone | Desktop |
|---|---|---|
| Steer | Drag anywhere | ← → or A D |
| Sail | Hold the round button | Hold Space |
| Pause | Leave the page | Esc |

## Files

- `index.html`: the page, menus and styles
- `game.js`: rules, waves the boat rides on, daily courses, scoring, sound and sharing
- `world.js`: sky, water, light, models and camera effects
- `m/`: textures, skies and 3D models

three.js 0.170.0 loads from jsDelivr, and the fonts load from Google Fonts.

## Good to know

- Scores, sails and friends' wrecks are saved only in each player's browser. There are no accounts or leaderboard yet.
- Players' scores are not checked by a server, so they can be faked.
- On its own website, shared links use that website's address. `HOME` in `game.js` is used only on claude.ai and localhost.

## Credits

See [CREDITS.md](CREDITS.md).
