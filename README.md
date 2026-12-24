# One Crossing

A 3D survival sailing game for phone and desktop. Every day brings one new sea, the same for everyone, and one attempt that counts. Carry your cargo from harbour to harbour, or lose it all.

## Play it on your computer

The game loads its files with JavaScript modules, so opening `index.html` directly will not work. Start a small web server in this folder:

```
npx serve
```

Then open the address it prints.

## Put it online

On Vercel, import this repository, choose "Other" as the framework, and leave the build settings empty. Every push to `main` updates the live site.

### Switch on accounts

1. In the Vercel project, open **Storage**, create a **Neon** Postgres database and connect it to this project. That adds `DATABASE_URL`.
2. Redeploy. The tables are created on the first visit.
3. Optional: set `ADMIN_NAME` to your own sailor name, after you have created that sailor. It adds a help desk to your account screen, where you can make reset codes and remove sailors.

Without a database the game still works, and the sign-in and leaderboard buttons stay hidden.

## Controls

| | Phone | Desktop |
|---|---|---|
| Steer | Drag anywhere | ← → or A D |
| Sail | Hold the round button | Hold Space |
| Pause | Leave the page | Esc |

## Files

- `index.html`: the page, menus and styles
- `course.js`: the seas and daily courses, read by both the game and the server
- `account.js`: sign-in, recovery, friends and leaderboard screens
- `api/`: the server. `_lib/service.js` holds every rule
- `banner.jpg`: the picture shown when the link is shared
- `game.js`: rules, waves the boat rides on, daily courses, scoring, sound and sharing
- `world.js`: sky, water, light, models and camera effects
- `m/`: textures, skies and 3D models

three.js 0.170.0 loads from jsDelivr, and the fonts load from Google Fonts.

## Good to know

- Passwords and secret answers are stored only as salted scrypt hashes, so nobody can read them back, including the owner. A lost password is replaced, never revealed.
- The server refuses impossible results (too fast, too much cargo, a second attempt). It does not replay the whole run, so a skilled cheat could still fake a believable one.
- Guests' progress stays in their browser. Creating a sailor brings their cargo along.
- The link banner uses the full web address. If the site moves, change it in the `og:` and `twitter:` tags in `index.html`.

## Tests

`npm install`, then `npm test`. They run the server against a real Postgres engine in memory.

## Credits

See [CREDITS.md](CREDITS.md).
