# Gouda Heights: website and downloads

The website of [Gouda Heights](https://gouda-heights.vercel.app) and every released version of the game. The game's own code is not in here.

## Bring out an update

1. Open [a new release](https://github.com/abovlimits/gouda-heights-downloads/releases/new).
2. Tag: the new version with a `v` in front, for example `v1.1.0`. It has to be higher than the one before.
3. Description: what is new, one line each, starting with `- `. The website and the popup in the game show these lines.
4. Attach the setup file (`GoudaHeightsDemo-Setup-1.1.0.exe`) and press **Publish release**.

A few minutes later the website offers the new version, and every older copy of the game shows a popup at its next start.
Drafts and pre-releases stay invisible.

## How it hangs together

- `api/latest.js` reads the newest release from GitHub and answers `/api/latest`. The website and the game both ask there.
- If the website does not answer, the game asks GitHub itself.
- Every push to `main` puts the website online again by itself (Vercel).
