# Roleplaying Game

A single-player, LLM-driven roleplaying game that uses the player's own OpenRouter key.

- [docs/vision.md](docs/vision.md): what we are building. Read it before designing or building anything.
- [docs/decisions.md](docs/decisions.md): what has been settled. Don't reopen these unless the owner does.

**Status:** first playable version, in `app/`. How it works is in [docs/design.md](docs/design.md). It is a static web page in plain HTML, CSS and JavaScript with no build step and no dependencies. Serve it with `tools/serve.ps1`; tests run in the browser at `/tests/`, and `/?demo` plays without a key.

## Rules

1. **The PC belongs to the player.** The LLM never writes the PC's thoughts or words. Treat any path that lets it happen as a serious bug, and prefer enforcing this in app code over only asking for it in a prompt.
2. **Keep the owner's decisions apart from our assumptions.** If something in `docs/vision.md` is only assumed or still open, say so when you rely on it.
3. **Never commit, log or print an API key.** This includes OpenRouter keys in test output and saved transcripts.

## Two kinds of agent

The files in `.claude/agents/` are the team that helps *build* the game. The Gamemaster, Narrator, characters and internal voice are roles *inside* the game. When a sentence could mean either, say "build team" or "in-game".

Use `/brainstorm <topic>` to put a design question to the build team.
