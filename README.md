# Roleplaying Game

A single-player text roleplaying game run by an AI Gamemaster. Bring your own OpenRouter key, choose a model, create a character and a world, and play.

Characters have hidden thoughts and don't always act on them. Dice decide how things turn out. What your character thinks and says is always up to you.

**Status:** first playable version, made for phones. Not yet played with a real model.

## Play

- <https://lucrmisc10-byte.github.io/roleplaying-game/> with your own OpenRouter key. Your key and stories stay in your browser; what you play is sent to OpenRouter, but thoughts never are.
- <https://lucrmisc10-byte.github.io/roleplaying-game/?demo> for a short scripted story that needs no key.

## Try it on this computer

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/serve.ps1
```

Then open <http://localhost:47615/?demo> for a short scripted story that needs no key, or <http://localhost:47615/> to play with your own OpenRouter key. Tests are at <http://localhost:47615/tests/>. Open them in a new tab, because they press Back.

## Put a new version online

The `gh-pages` branch holds what is in `app/`. After committing:

```powershell
git subtree push --prefix app origin gh-pages
```

What we are building: [docs/vision.md](docs/vision.md). How it works: [docs/design.md](docs/design.md).
