# Vision

A single-player text roleplaying game. The player plugs in an OpenRouter key, picks a model, and sets up a character, an initial backstory and lore, and a style and tone. A Gamemaster then runs a living world around that character.

This file separates what the owner has decided from what is only assumed. Change the first section only when the owner says so.

## Decided by the owner

### The one rule that is never broken

**Everything the player character (PC) thinks or says comes from the player. The LLM never writes it.** No invented dialogue, no invented thoughts, not even a small one to smooth over a scene.

### Settled rules of play

- **Exact words only.** The player writes what the PC says. A summary such as "I talk the guard into letting me through" does not work.
- **Reading people gives hints, never answers.** A high roll reveals quirks the player can interpret. The game never confirms a lie, and the hints are neither obvious nor clichéd.
- **PC thoughts are private.** They feed only the PC's personality, not the characters or the GM's steering of the story.
- **Personality has weight.** The PC's personality shows up as physical sensations and also changes dice rolls.
- **Open rolls show the options.** Before an open roll, the player sees each possible result and its numbers. The options are realistic for this character in this situation, so some results may not be possible at all.
- **No backing out.** Once the player types an action, the PC is doing it. Seeing the options does not let them change their mind.
- **Some rolls are secret.** Reading people is one: the player only gets what the PC notices.
- **The PC can die.** Death ends the story, and happens only when it is realistic. The list of options warns of death only when the PC could see the danger.
- **Hidden dangers stay hidden.** The options use only what the PC could know. A secret never changes the rolled result; it shapes what happens next.
- **Cheat mode.** An explicit tag lets the player step outside the rules to help route the story. What it can do is in [decisions.md](decisions.md).

Reasons are in [decisions.md](decisions.md).

### Where it runs

In the browser, designed for a phone screen first. It also opens on a computer, but the phone decides the layout.

### Setup

1. Enter an OpenRouter key.
2. Choose an LLM.
3. Define a character.
4. Give an initial backstory and lore.
5. Set style, tone and similar preferences.

The game introduces the setting, or asks the player for the starting point.

### Memory and world

- What happened earlier is not lost to the gamemaster.
- The world is more than one place and two people, and grows in normal play.

### Who does what during play

| Role | Job |
| --- | --- |
| **Player** | Makes the PC speak, act, or think. |
| **Gamemaster (GM)** | Leads the story, characters, memories, setting and lore. Sets a main thread and direction, and creates plots and subplots as play goes on. All of this is fed to the model that runs the gameplay. |
| **Characters (NPCs)** | Speak for themselves. Have hidden internal thoughts (what they want to do, or think they should do) that can differ from what they actually do. |
| **Narrator** | Describes what characters do. |
| **Internal voice** | Speaks the PC's physical sensations. |
| **Dice** | Determine how things go, both for actions the PC takes and for situations that happen. |

### The feeling to aim for

A complex world, populated by complex characters with complex behaviour, who are not always being straight with the PC.

## Assumed, to confirm with the owner

- The PC's **actions** are protected like thoughts and words: the player declares the attempt, the dice and the world decide the result, and the LLM never adds a further action for the PC.
- The internal voice stops at the body. "Your hands are shaking" is allowed. "You are afraid" is not, because it tells the player what the PC feels.
- Summarised speech is handed back to the player to put into words, and no time passes in the game.
- Honest people have quirks too, so a high roll on an honest person also shows something real. Otherwise, noticing anything at all would prove the lie.
- Thoughts shape feelings such as fears, desires and loyalties, never skills. Thinking "I am a great swimmer" does not improve a roll. Personality changes slowly, through repeated thoughts, so one convenient thought just before a roll does nothing.
- Cheat mode can steer the story, but it does not let the LLM write the PC's words or thoughts.
- NPCs' hidden thoughts are not shown on the page. They show only through behaviour, slips and consequences. A player who wants to know can open the Gamemaster's notes, which give a spoiler warning first.
- A page may play out the typed action in detail. That is more of the same action, never a further one.
- Going on without the PC (Continue, Something happens, Let time pass) is not the LLM acting for the PC: the PC stays with what they were doing.
- Dice are rolled by app code, not by the LLM, because a language model cannot produce fair random numbers and will drift towards the dramatic result.
- Rolls use a 20-sided die. The list of results is fixed before the die is rolled and cannot change afterwards.
- The OpenRouter key stays on the player's device and is sent only to OpenRouter.

## Team ideas, being tried

The owner has agreed to try these and may drop any of them after playing.

- **Life goes on without the PC.** Characters follow their own plans, whether or not the player turns up.
- **People get the PC wrong.** They act on what they saw or heard. Some hide it, some blurt it out, some misjudge kindly.
- **Talking is judged like real life.** Words are weighed against what the listener wants, fears and knows. A secret roll happens only when they are truly torn. Some say yes and never do it.
- **People remember what was said.** Promises and insults stick; the rest may be misquoted.
- **Everything typed is an attempt.** The player cannot declare results or invent items.
- **Trying again is allowed but costs something,** such as time, noise or an injury.
- **Say, Do and Think are separate buttons.** Saying and doing can be combined in one turn. A slip can be undone only before the game reacts.
- **Some failures leave marks that return later,** without making a show of it.
- **A low roll when reading someone still shows something true but less useful,** so the player cannot tell how well they rolled.
- **Facts are written down before they are hinted at** and do not change afterwards. Feelings can.
- **Reloading the page never gives a new roll.**

## Open questions

- **Audience:** the owner has put the game online for anyone. Is it built for other people, or mainly for the owner?
- **Dice:** what triggers a roll, and which other rolls are secret?
- **Undo:** can the player ever go back to an earlier point, for example after dying? For now only the newest page can be written again, with the same words and the same die.
- **Models:** we added an optional second model for the small jobs. Is that wanted?
- **Pacing:** the world moves when the player takes a turn or taps one of the buttons under More. It never moves in real time. Is that right?
- **GM secrets:** the Gamemaster's notes can be opened at any time. Is that right, or only after a story ends?
- **Personality:** thoughts are kept but don't yet affect the body or the dice, although that is decided. When should it be built?
