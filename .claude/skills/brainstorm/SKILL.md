---
name: brainstorm
description: Put a design question about the roleplaying game to the build team and bring back a recommendation. Use when the owner wants to brainstorm, compare approaches or decide how part of the game should work.
argument-hint: <topic or question>
---

# Brainstorm with the build team

Topic: $ARGUMENTS

If there is no topic, suggest the open question in `docs/vision.md` that blocks the most other work, and ask whether to start there.

Agents can't hear each other or the owner. You carry ideas between them, and you are the only one who talks to the owner.

1. **Frame it.** Read `docs/vision.md` and `docs/decisions.md`. State the question in a sentence or two. If the answer depends on a preference only the owner has, ask that first instead of having agents guess.
2. **Pick two to four agents** whose view would really change the answer. Agents cost the owner usage, so call the whole team only if they ask for it.

   | Agent | Ask about |
   | --- | --- |
   | `game-designer` | turn loop, inputs, dice, stakes |
   | `story-architect` | Gamemaster planning, plots, lore, pacing |
   | `character-psychologist` | hidden thoughts, behaviour, relationships, voice |
   | `llm-architect` | model calls, prompts, memory, cost |
   | `ux-designer` | setup, screens, input, readability |
   | `app-engineer` | stack, effort, what to build first |
   | `playtester` | how a proposal breaks |
   | `human` | whether it is true to life, and plain enough for the owner |

3. **Get independent answers.** Start them in parallel with the same question, anything the owner has said that isn't in the docs, and no hint of your own preference. Ask each for a recommendation, a worked example, the main risk, and what would change their mind, in about 400 words.
4. **Test the leading idea.** If they disagree on something important, put the strongest objection to the agent it concerns. For big decisions, give the leading proposal to `playtester`. One round is usually enough.
5. **Check it with `human`** before the owner sees it, and fix what rings false or is hard to follow. This is on top of the two to four agents above.
6. **Report to the owner in plain language.** Ask one question at a time, with an example from play. Give your recommendation, a short example of how it would play, where the team disagreed and why, and the decisions that are theirs. Don't paste the agents' reports.
7. **Record only what the owner accepts.** Add it to `docs/decisions.md`, and update `docs/vision.md` where it settles an assumption or an open question.
