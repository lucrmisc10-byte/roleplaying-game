# First version: design

How the first version works. The words sent to the models are in `app/js/prompts.js`. Owner decisions are in `decisions.md`; anything here that isn't there is the build team's choice.

## Shape

A static page in `app/`: plain HTML, CSS and ES modules, no build step, no dependencies, no server. It calls OpenRouter straight from the browser. `tools/serve.ps1` serves it locally. Tests run in the browser at `/tests/`.

Game rules, model calls, storage and interface live in separate modules. The rules must run without a key or a network.

**Demo mode** (`?demo`, and a "Try it without a key" link on the first screen) uses a scripted fake model, so the whole game can be seen and tested for free. It says clearly that it is a scripted demo.

## A turn

The stage is saved after every step, so a reload resumes and never repeats a roll.

1. **Think:** saved on the device, shown, and nothing else. No model call. Thoughts never enter any request.
2. **Say / Do:** held for 2 seconds with **Undo**, then committed. After that there is no way back.
3. **Referee** (no secrets). `needs_words`, `needs_attempt` and `not_there` return the text to the input with a fixed message; no time passes.
4. **App rolls** a d20 with `crypto.getRandomValues`, saves it with the bands, then shows anything. The pre-made roll is never logged or displayed before the player taps Roll.
   - `act`, `event`: open roll, shown in the sheet.
   - `read`: secret. 1-7 low, 8-14 middle, 15-20 high. The app gives the GM that trace once; later reads ask the GM for another true detail of that tier. An unchanged repeat reuses the stored result.
   - `persuade`: secret. 1-7 no, 8-13 partly, 14-20 yes. Sent to the GM as `lean`, for use only if the listener is torn.
   - Nothing on screen, in the page or in the console ever shows that a secret roll happened.
5. **GM** (all secrets): decides events, writes every spoken line, updates state.
6. **Writer** (no secrets): places the events into blocks. The app fills in `npc` blocks from the GM's speech events.
7. **Checks**, then the blocks are shown together.

Setup makes a **World** call, then the Writer turns its opening events into the first scene.

| Call | Given | Never given | max_tokens |
| --- | --- | --- | --- |
| World | character, backstory, lore, style, keep-out | thoughts | 4000 |
| Referee | character sheet, PC condition and items, place, who is present and how they look, last 4 turns as shown, earlier attempts, input | thoughts, facts, NPC minds, thread | 800 |
| GM | full state, last 12 turns as shown, due steps, input, rolled band, `READING` or `lean` | thoughts, unrolled bands | 2000 |
| Writer | style, place, public looks, last 4 turns, input, rolled band label, events | thoughts, facts, NPC minds, roll kind, reading tier, lean | 1200 |

Player text goes into the user message as JSON inside `DATA`. Older turns stay on the device; `remember` lines persist, newest 12 per character.

## Checks in code

**Bands:** integers, sorted, covering 1-20 with no gap or overlap; 3 to 5 of them; at least two tiers; as numbers rise, tier never falls and harm never rises; labels at most 70 characters, no quotation marks, none of `you say/tell/ask/shout/think/know/realise/feel/want/decide/believe/fear/hope`, and no hint words such as `secretly` or `unaware`. Death needs `danger` to be exact text from the visible scene and "die" in the label. An unchanged repeat needs a `cost`.

**GM:** known characters only; time never goes back; facts are never edited; `dead` counts only if the rolled band's harm is `death`. An event that shares a run of 5 or more words with a fact's `truth`, or a character's `hidden`, `lie` reason or `truth`, is rejected, except inside a spoken line.

**The PC rule**, on narrator and body blocks and on the GM's non-speech events:

1. Structure: the app prints the player's text itself, and no shape has a PC speaker.
2. Information: thoughts are never sent.
3. The prompts.
4. Text check. Flag quotation marks; "you" or the PC's name as a subject, except with see, hear or smell, or a physical result (miss, slip, fall, stumble, land) on a turn with an open roll; "your hand/fingers/feet/eyes" doing something chosen (reaches, finds, grabs, closes); emotion words tied to the PC in any form ("relief washes over you", "fear grips you"); "something feels wrong"; "clearly", "obviously", "lying".
5. Repair: one rewrite that quotes the bad sentences. Then the app deletes any sentence that is still flagged. If nothing is left, show the rolled label and the spoken lines.

The check would rather flag an innocent sentence than let a bad one through. It assumes English. Known misses are listed in the tests as expected failures, not hidden.

**All model text** is shown with `textContent`. Never `innerHTML`.

## OpenRouter

Base `https://openrouter.ai/api/v1`, `Authorization: Bearer KEY`. `GET /key` checks a key. `GET /models` (send the key) lists models: need text output, `context_length` of 32k or more, and `structured_outputs` or `response_format` in `supported_parameters`. `POST /chat/completions` with `stream:false`, `response_format` json_schema strict when `structured_outputs` is supported, else `json_object` with the schema in the prompt, and `provider:{require_parameters:true}`.

Reasoning uses up `max_tokens`. If the model has a `reasoning` object: not mandatory, send `{effort:"none"}`; mandatory, use its lowest effort and triple `max_tokens`.

Errors: 401 bad key; 402 no credit; 403 refused if `metadata.reasons` exists, else a key limit; 408, 429, 502, 503 retry twice (`Retry-After`, else 2s then 6s); a 200 may still hold `error` or `choices[0].error`; `finish_reason` `length` retries once with double tokens; `content_filter` is a refusal. Never show or log a raw error body. Bad JSON: strip fences, take first `{` to last `}`, validate, retry once with the errors, then stop and keep the stage.

**The key:** OpenRouter advises against keeping keys in browser storage. So it is held in memory by default, in a password field that a password manager can fill. "Remember on this phone" is off by default and says anyone using this phone could spend the credit. The key is never in saves, exports, URLs, errors, the console or request bodies.

## Screens

Phones first: 360 to 430 px wide, thumb use, keyboard often open. On a computer, the same column centred.

Colours: background `#E3E8E7`, ink `#14252B`, muted `#3D4F54`, panel `#F6F9F8`, control borders `#6B7C80`, hairlines `#9AA8AA`, red `#8A2B2B`, speech `#1F5668`. Literata for story text (18px, adjustable), Instrument Sans for controls, with good system fallbacks. Voices must differ by more than colour: speech has the name and quotation marks in bold; body is red italic with a label; PC words are in a dark block with quotation marks; actions are in a dark block without them; thoughts have a dashed outline and "Nobody in the story knows"; narrator is plain.

**Setup,** one step per screen with Back, drafts saved: key (**Check key**), model (search, price, **Use this model**), character (name required; body, skills, habits; **Next** or **Start now**), past and world (**Next**), style and tone and what to keep out (**Begin**). Never cut long text silently. Never mention that someone will be lying.

**Play:** header with place and Menu; story; dock with the text box and **Think it** (dashed, left, apart), **Do it** (outlined), **Say it** (filled). Buttons 48px high, off when empty. Text at least 16px so iOS doesn't zoom. Enter makes a new line. The dock sits above the keyboard (`visualViewport`), respects safe areas, and sending closes the keyboard. New text scrolls the player's last block to the top unless they scrolled away. No suggested lines, ever.

**Open roll:** a bottom sheet titled with the player's own words, the reasons, then one row per result. Row height grows with its chance; each row says "9 in 20". **Roll** stays pinned. There is no cancel; the sheet can shrink to a "Roll waiting" bar. The number spins briefly, the row is marked, then the line "14: Glances off" stays in the story.

**Waiting:** wording depends only on time. "The story continues…", at 12s "Still writing. This can take half a minute.", at 40s "Slower than usual." with **Stop waiting**. The player can draft but not send.

**Errors,** under the player's block, which always stays:

| Case | Text | Buttons |
| --- | --- | --- |
| Bad key | OpenRouter didn't accept this key. Your story is safe. | Change key |
| No credit | Your OpenRouter credit has run out. Add some, then carry on from here. | Open OpenRouter, Try again |
| Rate limit | Too many requests just now. Wait a moment. | Try again |
| No connection | Can't reach OpenRouter. Check your connection. | Try again |
| Refused | This model wouldn't continue the scene. | Try again, Change model |
| Unusable | The reply couldn't be used. Nothing has happened in the story. | Try again |

After an open roll, add "Your 14 stands." Handed-back text: "Write the exact words {name} says. No time has passed." / "Say what {name} tries to do." / "{name} doesn't have that."

**Menu:** Thoughts (read-only), Stories (several, delete asks first), New story, Change key, Change model, Text size, Download story as text (no key, no secrets). Saves are automatic, and it says clearing browser data deletes them.

**Death:** the last paragraph, then "{name} died here." The dock goes; **Read from the start** and **New story** remain. Never explain a hidden cause.

**Accessibility:** real buttons and labels, visible focus, 48px targets, each finished reply announced once, the sheet traps focus, reduced motion respected, usable at 200% zoom.

## Not in this version

Cheat mode, subplots, long memory, and personality from thoughts affecting the body or the dice.
