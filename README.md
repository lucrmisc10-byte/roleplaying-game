# Roleplaying Game

A single-player text roleplaying game run by an AI Gamemaster. Bring your own OpenRouter key, choose a model, create a character and a world, and play.

Characters have hidden thoughts and don't always act on them. Dice decide how things turn out. What your character thinks and says is always up to you.

**Status:** first playable version, made for phones.

## Try it on this computer

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/serve.ps1
```

Then open <http://localhost:47615/?demo> for a short scripted story that needs no key, or <http://localhost:47615/> to play with your own OpenRouter key. Tests are at <http://localhost:47615/tests/>. Open them in a new tab, because they press Back.

What we are building: [docs/vision.md](docs/vision.md). How it works: [docs/design.md](docs/design.md).
