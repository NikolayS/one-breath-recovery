# One Breath: bring your progress

[One Breath](https://github.com/NikolayS/one-breath) is a freediving game. It moved from `nikolays.github.io/one-breath` to
[freediver.dev](https://freediver.dev/). Browsers keep saved data apart for each address, so your dives, credits and gear don't
follow you on their own. This small page saves them to a file that the game can open.

## Move your progress

1. In the same browser, on the same device where you played, open **https://nikolays.github.io/one-breath-recovery/**
2. Press **Save my progress**. Your browser downloads `One-Breath-old-address-<date>.json`.
3. Open [Settings in the game](https://freediver.dev/#settings). Under **Your progress**, choose **Restore backup**.
4. Pick the file. The game shows what is in it before anything changes.

### If it doesn't work

- **"No One Breath save here."** Saves belong to one browser and one profile. Try the browser you played in. If you played from
  an icon on an iPhone's home screen, that app may keep its own storage, which this page can't see.
- **Nothing downloads.** Browsers inside other apps may refuse downloads. Open the page in Safari or Chrome.
- **The save is damaged.** The page rescues what it can read and offers the damaged original as a second file. The game can't
  open that one, but keep it in case it can be repaired.
- **The save is gone.** Clearing site data removes it. Safari can also delete the data of a site after seven days of browser use
  without a visit to it. This page can't bring that back.

## Your data

- The page reads your save only when you press the button.
- It doesn't send, change or delete anything. The file goes from your browser to your downloads.
- It has no cookies, analytics or outside files. Its Content Security Policy allows only its own script and style, by hash.
- It reads only what One Breath stored: `abyss.game.v1` with its `.kept` and `.damaged` copies, the survey photos under
  `abyss.survey.v1.*`, and `one-breath-rings`.

The file isn't encrypted. It holds your logbook and any survey photos from the game.

## Development

You need [Bun](https://bun.sh/) and nothing else.

    bun build.ts            # src/ → docs/index.html
    bun build.ts --check    # fails if docs/index.html is out of date
    bun test                # made-up saves, damage, and the published page
    bunx -p typescript tsc  # types in src/ (downloads TypeScript)

| File | What it does |
| --- | --- |
| `src/export.ts` | Reads the save and lays out the backup file |
| `src/page.ts`, `page.html`, `page.css` | The page |
| `build.ts` | Puts it all into one file with its policy |
| `docs/index.html` | The built page, as published |

Don't edit `docs/index.html` by hand. A changed script no longer matches its hash, and the browser won't run it. If the output
differs without a change in `src/`, compare Bun versions. The committed page was built with Bun 1.3.5.

## Hosting

GitHub Pages serves the `docs` folder of the `main` branch.

**Don't set a custom domain or add a `CNAME` file.** The page can see the old saves only at `nikolays.github.io`. A custom
domain on the user site `nikolays.github.io` would move this page as well.
