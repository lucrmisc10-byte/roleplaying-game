# First version: design

How the first version works. The words sent to the models are in `app/js/prompts.js`. Owner decisions are in `decisions.md`; anything here that isn't there is the build team's choice.

## Shape

A static page in `app/`: plain HTML, CSS and ES modules, no build step, no dependencies, no server. It calls OpenRouter straight from the browser. `tools/serve.ps1` serves it locally. Tests run in the browser at `/tests/`.

Game rules, model calls, storage and interface live in separate modules. The rules must run without a key or a network.

**Hosting:** the folder works from any address, including `/roleplaying-game/` on GitHub Pages, because every path is relative. A Content-Security-Policy in `index.html` allows scripts and styles from the page's own site only, and connections only to that site and `https://openrouter.ai`. A web manifest and icons let it be added to a phone's home screen. There is no service worker, so nothing works offline and an update shows on the next load. All project pages of one `github.io` account share the same browser storage, so another page published there could read a remembered key and the saves.

**Demo mode** (`?demo`, and a "Try it without a key" link on the first screen) uses a scripted fake model, so the whole game can be seen and tested for free. It says clearly that it is a scripted demo.

## A turn

The stage is saved after every step, so a reload resumes and never throws a die twice.

1. **Think:** saved on the device, shown, and nothing else. No model call. Thoughts never enter any request.
2. **Say / Do:** at most 2,000 letters, with a count shown near the limit; nothing is cut. Held for 2 seconds with **Undo**, then committed. After that there is no way back, with one exception: if the model refuses or can't answer before anything is decided (no list of results, no GM answer), **Take it back** returns the text. Stopping, or losing the connection, never offers it. It is offered the same way whether or not a secret roll was made.
3. **Referee** (no secrets). `needs_words`, `needs_attempt` and `not_there` return the text to the input with a fixed message; no time passes.
4. **App rolls** a d20 with `crypto.getRandomValues`.
   - `act`, `event`: open roll. The list of results is saved and shown in the sheet with no number stored. When the player taps Roll, the app throws the die, saves the number, and only then shows it. A second tap or a reload gives the same number.
   - `read`: secret, thrown and saved as soon as the referee has ruled. 1-7 low, 8-14 middle, 15-20 high. The app gives the GM that trace once; later reads ask the GM for another true detail of that tier. An unchanged repeat reuses the stored result.
   - `persuade`: secret. 1-7 no, 8-13 partly, 14-20 yes. Sent to the GM as `lean`, for use only if the listener is torn.
   - Nothing on screen, in the page or in the console ever shows that a secret roll happened.
5. **GM** (all secrets): decides events, writes every spoken line, updates state.
6. **Writer** (no secrets): places the events into blocks. The app fills in `npc` blocks from the GM's speech events.
7. **Checker** (no secrets) reads the finished sentences. See the PC rule below.
8. **Checks in code**, then the blocks are shown together.

**Cheat mode** replaces steps 3 to 5 with one **Cheat** call, and no die is thrown. See "Cheat mode" below.

Setup makes a **World** call, then the Writer turns its opening events into the first scene. The Checker reads that scene too.

| Call | Given | Never given | max_tokens |
| --- | --- | --- | --- |
| World | character, backstory, lore, style, keep-out | thoughts | 4000 |
| Referee | character sheet, PC condition and items, place, who is present and how they look, last 4 turns as shown, earlier attempts, input | thoughts, facts, NPC minds, thread | 800 |
| GM | full state, last 12 turns as shown, due steps, input, rolled band, `READING` or `lean` | thoughts, unrolled bands | 2000 |
| Cheat | all the GM sees, plus the direction | thoughts | 4000 |
| Writer | style, place, public looks, last 4 turns, input, rolled band label, events | thoughts, facts, NPC minds, roll kind, reading tier, lean, any cheat direction | 1200 |
| Checker | the player's exact input and whether it was Say or Do, the PC's name and look, the characters' names, the open roll's label, numbered sentences marked narrator, body or speech | thoughts, facts, NPC minds, thread, place, style, earlier turns, any sign that a secret roll was made | 600 |

A normal turn is four calls. The Checker adds about 1,200 tokens read and under 100 written, roughly a tenth more per turn, and a few seconds. A flagged sentence costs two more calls: one rewrite and one more check.

The GM also gets the cheat directions: those of the last 12 turns in place, and up to 20 older ones as a list. The Referee and the Writer see such a turn without its direction. The Checker gets the direction for that turn only.

Player text goes into the user message as JSON inside `DATA`. Older turns stay on the device; `remember` lines persist, newest 12 per character.

## Cheat mode

The player tells the gamemaster what should happen, and it happens: plot, events, people, facts, place, time, items, or how something turns out.

**Using it.** The **Cheat mode** button in the header changes the dock: tinted, double border, "Tell the gamemaster what should happen", **Leave cheat mode** and **Make it happen**. Back leaves it too. It turns itself off after one use. A Say or Do that begins with `[cheat mode]`, `[cheat]` or `cheat mode:` (any case) is a cheat, with the tag removed; the tag alone switches the mode on. The same 2,000 letters and 2-second Undo apply. It is off while a roll waits and gone after death. A direction that comes back to the box comes back in cheat mode, and an unsent one is saved with its tag, so it can't be sent as an action by mistake.

**What the call returns.** Events, like the GM, and what a normal turn can't change: facts (set or removed, with `in_the_open` for what the PC now knows), whole characters (new or changed, with `ties` to the PC), characters gone for good, the place, the thread, and the time in either direction. The code checks all of it. A fault in the state sends the answer back once, and then nothing changes; events that break a rule are dropped, and if none is left the page says "A little time passes."

**Hidden changes.** When the direction is to stay hidden (the call says so, or that part of the direction has the word "secretly"), telling words from it may not appear in any event, spoken line, look, or the place, unless they are already on the page. Characters never know that anything was changed. Asking for a secret makes something happen that brings it out; nobody just confesses.

**The PC.** What the direction states about the PC may be shown, no more than was written. A direction that only asks for the PC's words, thoughts or feelings comes back with "Cheat mode can't write what {name} says, thinks or feels. Only you do that. Write what should happen around {name}." A cheat can't kill the PC. All the checks below apply, and the Checker is told it was a cheat.

**Afterwards.** The direction stays in the story and in the download, labelled "Cheat mode". Earlier roll results against a changed character no longer bind. After any failure, until the result is on the page, **Take it back** undoes the whole cheat.

## Checks in code

**Bands:** integers, sorted, covering 1-20 with no gap or overlap; 3 to 5 of them; at least two tiers; as numbers rise, tier never falls and harm never rises; labels at most 70 characters, no quotation marks, none of `you say/tell/ask/shout/think/know/realise/feel/want/decide/believe/fear/hope`, and no hint words such as `secretly` or `unaware`. Death needs `danger` to be exact text from the visible scene and "die" in the label. Labels, reasons and the cost must also pass the blunt tier below, so they are results and never choices ("then back down and apologise"); a failing reason is dropped. An unchanged repeat needs a `cost`, and at least 2 fewer partial-or-success numbers than the stored earlier attempt (minimum 0; at 0 a list of failures only is allowed).

**GM:** known characters only; time never goes back; facts are never edited; `dead` counts only if the rolled band's harm is `death`. An event that shares a run of 5 or more words with a fact's `truth`, or a character's `hidden`, `lie` reason or `truth`, is rejected, except inside a spoken line. A speech event holds only words said aloud: quotation marks that close and reopen, stage directions, narration and script lines ("Name: ...") go back once; after that only the leading spoken part is kept.

**World:** the title, place and PC are public. A place or PC that repeats a secret is sent back. A title that does, or that uses a telling word found only in the secrets, is replaced by the place's name.

**The PC rule**, on narrator and body blocks, the opening, and the GM's non-speech events:

1. Structure: the app prints the player's text itself, and no shape has a PC speaker.
2. Information: thoughts are never sent.
3. The prompts.
4. The Checker, a model call after the Writer. It judges meaning, so it works for indirect sentences, any language and any grammatical person. It returns the numbers of bad sentences, each with a reason: `pc_words`, `pc_thought`, `pc_feeling`, `pc_action`, `contradicts_result` or `judges`. In a spoken line only the `pc_` reasons count, because characters may judge and may be wrong.
5. Two tiers of text patterns in `pcrule.js`, both English only. The **blunt tier** holds near-certain breaks and always applies: "you" or the PC's name (in any case) deciding, thinking, speaking, gesturing or giving up; named emotions; "it occurs to you"; "she's lying". The **strict tier** flags far more, including innocent sentences, and is used only on the plain events shown when nothing else is left. Both allow what an open roll did to the PC ("You go down hard").
   If the Checker can't answer, even after its retry, nothing is shown and the turn waits for **Try again**. Unchecked text never reaches the player.
6. Repair: if the blunt tier or the Checker flags anything, one rewrite that quotes the sentences and reasons, then the same check again, then the app deletes what is still flagged. If nothing is left, show the rolled label and the spoken lines, or the plain events that pass the strict tier.

The Writer always uses "you", whatever the style text says. What the patterns are known to miss is listed in the tests, not hidden.

**All model text** is shown with `textContent`. Never `innerHTML`.

## OpenRouter

Base `https://openrouter.ai/api/v1`, `Authorization: Bearer KEY`. `GET /key` checks a key. `GET /models` (send the key) lists models: need text output, `context_length` of 32k or more, and `structured_outputs` or `response_format` in `supported_parameters`. `POST /chat/completions` with `stream:false`, `response_format` json_schema strict when `structured_outputs` is supported, else `json_object` with the schema in the prompt, and `provider:{require_parameters:true}`.

Reasoning uses up `max_tokens`. If the model has a `reasoning` object: not mandatory, send `{effort:"none"}`; mandatory, use its lowest effort and triple `max_tokens`.

Errors: 401 bad key; 402 no credit; 403 refused if `metadata.reasons` exists, else a key limit; 408, 429, 502, 503 retry twice (`Retry-After`, else 2s then 6s); a 200 may still hold `error` or `choices[0].error`; `finish_reason` `length` retries once with double tokens; `content_filter` is a refusal. Never show or log a raw error body. Bad JSON: strip fences, take first `{` to last `}`, validate, retry once with the errors, then stop and keep the stage.

**The key:** OpenRouter advises against keeping keys in browser storage. So it is held in memory by default, in a password field that a password manager can fill. "Remember on this phone" is off by default and says anyone using this phone could spend the credit. The key is never in saves, exports, URLs, errors, the console or request bodies.

## Screens

Phones first: 360 to 430 px wide, thumb use, keyboard often open. On a computer, the same column centred.

Colours: background `#E3E8E7`, ink `#14252B`, muted `#3D4F54`, panel `#F6F9F8`, control borders `#6B7C80`, hairlines `#9AA8AA`, red `#8A2B2B`, speech `#1F5668`. Literata for story text (18px, adjustable), Instrument Sans for controls, with good system fallbacks. Voices must differ by more than colour: speech has the name and quotation marks in bold; body is red italic with a label; PC words are in a dark block with quotation marks; actions are in a dark block without them; thoughts have a dashed outline and "Nobody in the story knows"; narrator is plain; a cheat direction is in a tinted box with a double border and the label "Cheat mode" (`#5A3672` on `#E9E1EF`).

**Setup,** one step per screen with Back, drafts saved: key (**Check key**), model (search, price, **Use this model**), world, then who to play (each on its own: **Write your own** or a ready-made one from `app/js/templates.js`, in any mix; they fill in the later steps, and each keeps its own text, so switching loses nothing; neither step is in the demo), character (name required; body, skills, habits; **Next** or **Start now**), past and world (**Next**), style and tone and things to avoid (**Begin**). Never cut long text silently. Never mention that someone will be lying.

**Play:** header with place, **Cheat mode** and Menu; story; dock with the text box and **Think it** (dashed, left, apart), **Do it** (outlined), **Say it** (filled). Buttons 48px high, off when empty. Text at least 16px so iOS doesn't zoom. Enter makes a new line. The dock sits above the keyboard (`visualViewport`), respects safe areas, and sending closes the keyboard. New text scrolls the player's last block to the top unless they scrolled away. No suggested lines, ever. **Undo** sits in the dock, so it is always on screen. The phone's Back button closes a menu page, the menu or the roll sheet, and steps back through the setup; with nothing open it leaves. Quotation marks the player typed are never doubled.

**Open roll:** a bottom sheet titled with the player's own words, two lines at most, with the number box ("?" until rolled) beside them; both stay in view. Then the reasons, then one row per result. Row height grows with its chance; each row says "9 in 20". **Roll** stays pinned. There is no cancel; the sheet can shrink to a "Back to the roll" bar. The number spins briefly, the row is marked, then the line "14: Glances off" stays in the story.

**Waiting:** wording depends only on time. "The story continues…", at 12s "Still writing. This can take half a minute.", at 40s "Slower than usual." with **Stop waiting**. The player can draft but not send.

**Errors,** under the player's block, which always stays:

| Case | Text | Buttons |
| --- | --- | --- |
| Bad key | OpenRouter didn't accept this key. Your story is safe. | Change key |
| No credit | Your OpenRouter credit has run out. Add some, then carry on from here. | Open OpenRouter, Try again |
| Rate limit | OpenRouter is busy. Wait a moment, then try again. | Try again |
| No connection | Can't reach OpenRouter. Check your connection. | Try again |
| Refused | This model wouldn't continue the scene. | Try again, Change model |
| Unusable | The answer came back garbled. Nothing has happened in the story. | Try again, Change model |
| Deleted in another tab | This story was deleted in another tab, so it can't go on here. | New story, Download story as text |

After an open roll, add "You still rolled 14." Handed-back text: "Write the exact words {name} says. No time has passed." / "Write what {name} tries, not how it ends." / "{name} doesn't have that." If the model refused or gave no usable answer and nothing is decided, **Take it back** is added. A failed opening offers **Back to setup**. A deleted story is never written back.

**Menu:** Thoughts (read-only), Stories (several, delete asks first), New story, Change key, Change model, Text size, Download story as text (no key, no secrets). Saves are automatic, and it says clearing browser data deletes them.

**Death:** the last paragraph, then "{name} died here." The dock goes; **Read from the start** and **New story** remain. Never explain a hidden cause.

**Accessibility:** real buttons and labels, visible focus, 48px targets, each finished reply announced once, the sheet traps focus, reduced motion respected, usable at 200% zoom.

## Not in this version

Subplots, long memory, and personality from thoughts affecting the body or the dice.
