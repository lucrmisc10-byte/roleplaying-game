# Design

How the game works. The words sent to the models are in `app/js/prompts.js`. Owner decisions are in `decisions.md`; anything here that isn't there is the build team's choice.

## Shape

A static page in `app/`: plain HTML, CSS and ES modules, no build step, no dependencies, no server. It calls OpenRouter straight from the browser. `tools/serve.ps1` serves it locally. Tests run in the browser at `/tests/`.

Game rules, model calls, storage and interface live in separate modules. The rules must run without a key or a network.

**Hosting:** the folder works from any address, including `/roleplaying-game/` on GitHub Pages, because every path is relative. A Content-Security-Policy in `index.html` allows scripts and styles from the page's own site only, and connections only to that site and `https://openrouter.ai`. A web manifest and icons let it be added to a phone's home screen. There is no service worker, so nothing works offline and an update shows on the next load. All project pages of one `github.io` account share the same browser storage, so another page published there could read a remembered key and the saves.

**Demo mode** (`?demo`, and a "Try it without a key" link on the first screen) uses a scripted fake model, so the whole game can be seen and tested for free. It says clearly that it is a scripted demo.

## A turn

The stage is saved after every step, so a reload resumes and never throws a die twice. The player waits for four calls on a normal turn: Referee, GM, Writer, Checker.

1. **Think:** saved on the device, shown, and nothing else. No model call. Thoughts never enter any request.
2. **Say / Do:** at most 2,000 letters, with a count shown near the limit; nothing is cut. Held for 2 seconds with **Undo**, then committed. After that there is no way back, with one exception: if the model refuses or can't answer before anything is decided (no list of results, no GM answer), **Take it back** returns the text. Stopping, or losing the connection, never offers it. It is offered the same way whether or not a secret roll was made.
3. **Referee** (no secrets). `needs_words`, `needs_attempt` and `not_there` return the text to the input with a fixed message; no time passes.
4. **App rolls** a d20 with `crypto.getRandomValues`.
   - `act`, `event`: open roll. The list of results is saved and shown in the sheet with no number stored. When the player taps Roll, the app throws the die, saves the number, and only then shows it. A second tap or a reload gives the same number.
   - `read`: secret, thrown and saved as soon as the referee has ruled. 1-7 low, 8-14 middle, 15-20 high. The app gives the GM that trace once; later reads ask the GM for another true detail of that tier. An unchanged repeat reuses the stored result.
   - `persuade`: secret. 1-7 no, 8-13 partly, 14-20 yes. Sent to the GM as `lean`, for use only if the listener is torn.
   - Nothing on screen, in the page or in the console ever shows that a secret roll happened.
5. **GM** (all secrets): decides events, writes every spoken line, moves the scene, adds people, places, facts and plots, and returns only what changed. Anyone who speaks must be a person in the story and speak in exact words; speech that is only reported in an event is sent back.
6. **Writer** (no secrets): writes the page around the events. It plays out what the player typed in detail and may add ordinary detail of the place, time and weather, but no plot fact, no verdict on a person, and nothing the PC does beyond what was typed. The app fills in `npc` blocks from the GM's speech events.
7. **Checker** (no secrets) reads the finished sentences. See the PC rule below.
8. **Checks in code**, then the blocks are shown together.

**Cheat mode** replaces steps 3 to 5 with one **Cheat** call, and no die is thrown. See "Cheat mode" below.

**Continue, Something happens** and **Let time pass** (until evening, until morning, a few days) start at step 5: the PC does nothing, so there is no Referee and no die. The code checks that the clock ends where the player asked.

**Rewrite this page** runs steps 5 to 8 again with what was wrong. The input, the die and everything that was true before the page stay; how it is told and how people behave may change. The old page is kept until the new one is ready, and **Take it back** restores it after a failure, also after a reload. On the first page only the telling changes. A page on which the PC died can't be rewritten.

**The opening:** setup makes a **World** call (the first places and people only), then an **Opening** call writes the first page. The rest of the world, plots included, is made by a **Town** call after that page, so the player waits for less. The waiting screen lists the steps and shows which one is running. The first page says where and when this is, what is going on, why the PC is here (only from what the player wrote) and what is in front of them, before anyone speaks. The Checker reads it with the player's setup text beside it.

**After a page,** one at a time and never in the player's way: **Town** once, a **Snapshot** of how things stand, the **Keeper** when enough turns have grown old, and the **Director** when the plan is due. If one fails, the story goes on with what it has and that job rests for three turns.

| Call | Given | Never given | max_tokens |
| --- | --- | --- | --- |
| Starts | character, past, world, style, keep-out | thoughts, a ready-made world's hidden material | 700 |
| World, Town | character, backstory, lore, chosen start, style, keep-out, a ready-made world's hidden material; for Town, what World made | thoughts | 7000 each |
| Referee | character sheet, PC condition and items, place, who is present and how they look, last 4 turns as shown, earlier attempts, input | thoughts, facts, NPC minds, plan | 900 |
| GM | full state, all of the story (see "Memory"), the plan and which part is due, due steps, the last snapshot, what to rest, input, rolled band, `READING` or `lean` | thoughts, unrolled bands, a ready-made world's hidden material | 5000 |
| Cheat | all the GM sees, plus the direction | thoughts | 7000 |
| Opening | style, lore, the player's setup text, place, public looks, introduction, events, length | thoughts, facts, NPC minds, plan | 3000 |
| Writer | style, place, weather, public looks, PC condition now and before, last 3 turns, input, rolled band label, events, length, what to rest | thoughts, facts, NPC minds, plan, roll kind, reading tier, lean, any cheat direction | 2400 |
| Checker | the player's exact input and its kind (on the first page, the setup text), the PC's name and look, the characters' names, the open roll's label, numbered sentences marked narrator, body or speech | thoughts, facts, NPC minds, plan, earlier turns, any sign that a secret roll was made | 900 |
| Snapshot | the pages since the last one (at most 6) and what was known before them | thoughts, facts, NPC minds, plan | 1800 |
| Keeper, Fold | turns as the player saw them, notes made so far; for Fold, chapters | thoughts, facts, NPC minds, plan, cheat directions | 1400, 1200 |
| Director | everything true, the chapters, the last 6 turns, the old plan, a ready-made world's hidden material | thoughts | 3000 |

**Helper model** (optional, in the menu): does Starts, Referee, Checker, Snapshot, Keeper and Fold. The main model does the rest. Without one, the main model does everything.

**How much is read,** estimated from a simulated 200-turn story with a small lore text. A ready-made world adds about 1,600 tokens of lore to each GM call.

| | Turn 5 | Turn 50 | Turn 200 |
| --- | --- | --- | --- |
| GM request | 11,300 | 20,800 | 38,400 |
| All four calls the player waits for | 20,400 | 30,000 | 47,800 |

Beside the story: Town about 3,300 once, Snapshot about 2,500 after every page, Keeper about 3,600 every 6 or 7 turns, Director about 13,400 every 3 to 5 turns, plus 5,000 to 5,700 for a ready-made world in Town and Director. The price shown in the game assumes 36,000 read and 4,000 written a turn.

In the GM's data, what never changes comes first and what only grows comes next, so a provider that caches can reuse the start of the request. A flagged sentence costs two more calls: one rewrite and one more check.

Player text goes into the user message as JSON inside `DATA`.

## Memory

1. **Every finished turn reaches the GM word for word or inside a chapter, never neither.** A test checks this on every turn of the 200-turn story.
2. At least the 12 newest turns are word for word. When 6 more have grown old, the Keeper makes them a chapter: a short summary and the exact things that matter, plus notes on the people and places in them. Until it succeeds, those turns stay word for word.
3. The full log is never cut. When what was typed or who is here matches older turns, up to 3 of them go along word for word.
4. Chapters are folded together only when the request passes 70% of what the model can take. If a turn wouldn't fit at all, the player waits for that once.
5. The Director gets every page too: in a chapter, in full (the last 6), or as one line for each page in between.
6. The Keeper sees only what the player saw, and someone who gave their name later goes by their description in chapters about earlier pages. So the Journal may show everything it writes. Its text passes the PC rule, and a quotation that isn't in the turns is refused.
7. People and places that matter this turn are given in full, the others in short. A person's memories are never cut, and near-duplicates are left out.
8. What binds people is never dropped: promises, debts, gifts, injuries, threats. The Snapshot files them as lasting, code adds the ones it recognises (English only), and all of them reach the GM whenever that person is present. Of the small notes only the 8 newest do; older ones live on in the chapters. Words such as "I swear" or "I'll repay" are copied by code from the page, letter for letter. The PC's own are kept as `vows`, whoever or whatever they were made to, and stand in the Journal under "Your word" until the page shows them kept or broken.
9. Gestures, images and phrases used up on the last pages are listed for the GM and Writer to rest.

**How things stand now.** The Snapshot also keeps a public record: who is present and what they are doing, what is in progress, the weather and when it was seen, things that have changed (state, holder, place), how each place looks now, and one line per page for the Journal. It beats a place's first look in the GM's and Writer's data. A Keeper's note that it overtakes is marked as gone. Someone the page shows leaving is moved out of the scene, even if the GM forgot to, and where they went is kept, also when nobody saw. What the page shows the PC losing leaves the bag. The Snapshot isn't told of people no page has shown. After 90 minutes of story time the old weather is no longer given.

**Who knows what.** The GM is told that nobody knows the PC's backstory unless something says how. A character who knows something from off stage needs `knows_from`, and it has to be said or shown. Names and telling words found only in the PC's past send the answer back once; in a line about the PC, one such word is enough. A leak in other words is left to the prompt.

**Forms of address.** What the player types about how to address the PC ("Mistress, if you please, and Ginna") is kept with who heard it. The app corrects a wrong title in front of the PC's name in their lines, unless the GM has noted that they refuse. "Never dear" covers every word of its kind: a line with "my clever girl" goes back once, and then the words are taken out.

**Habits.** What each person keeps saying is listed to rest, and the sample line in how they talk is given only until they have spoken. Turned-round sentences ("Down goes the purse") send a page back once when there are two of them, or one after a recent page that had some. Things tied to one person, and repeated openings and phrases, are listed to rest.

Saves are in the browser's storage. A 300-turn story takes about 765,000 letters, and browsers usually allow about 5 million in all. A full store is reported before anything is sent. Old saves open and carry on.

## The world and the plan

**World** makes 2 to 4 places with ids, looks, objects and what is near what, 2 or 3 people, and the trouble the story starts from. **Town** adds more places and people, a main plot and two smaller ones whose steps have times. The GM adds to all of it in normal play, up to 60 people, 60 places, 60 facts and 6 open plots. Existing facts never change outside cheat mode. A step names who it needs, and the GM may drop one that play has made pointless.

**Names:** the app tracks which names the PC knows, and how much of each. Before that, the page and the Journal use one steady description; after "Mr Thale" they use Thale, not his first name. The description replaces a name only in narration about someone who is there. A letter, a list, a sign or a quotation is never changed, and a name read there doesn't say whom it belongs to: it counts once its owner says it or somebody calls them by it.

**Dates:** if the start gives a date for Day 1, code works out which date today is and which day of the story each date in the lore, the hidden material and the plots is. Months are counted as in our own calendar.

**The clock out of sight:** the GM moves a plot's step when somebody says on the page when they will act, and the Director moves or drops steps that play has overtaken. When a saved story is opened, a plan or note that was cut off is asked for again.

**Director:** keeps a hidden plan: a premise, where it is heading, and a chapter of 5 to 8 events, the last of which turns the chapter; what this scene brings (used and shown only while the PC is still at that place); what goes on elsewhere; and people or events not used yet. It is made after the first page and looked at again every 5 pages, or after 3 when something big has happened: a secret out, a plot settled, a new place, a planned event missed or made impossible, the chapter's last event, a cheat, or a `turning_point` the GM reports. So there is never more than one Director call in three turns. It plans situations, never outcomes and never the PC's choices; an event that decides for the PC is refused.

An event has a time, a trigger, or "next visit" with a place, and may say what it `needs` to still be true. The GM is told which 2 are due, and which wait for the PC at another place. It drops an event that no longer fits; a dropped event is never offered again, and the Director can't put it back.

**Ready-made worlds** are one file each in `app/js/worlds/`, listed by `app/js/templates.js`. Their `behind` part (hidden people, places, plots, a clock of dated events) goes only to the World, Town and Director calls and to the Gamemaster's notes. It is stored in the story, so later changes to the file don't alter a story under way.

## Cheat mode

The player tells the gamemaster what should happen, and it happens: plot, events, people, facts, place, time, items, or how something turns out.

**Using it.** The **Cheat mode** button under **More** changes the dock: tinted, double border, "Tell the gamemaster what should happen", **Leave cheat mode** and **Make it happen**. Back leaves it too. It turns itself off after one use. A Say or Do that begins with `[cheat mode]`, `[cheat]` or `cheat mode:` (any case) is a cheat, with the tag removed; the tag alone switches the mode on. The same 2,000 letters and 2-second Undo apply. It is off while a roll waits and gone after death. A direction that comes back to the box comes back in cheat mode, and an unsent one is saved with its tag, so it can't be sent as an action by mistake.

**What the call returns.** Events, like the GM, and what a normal turn can't change: facts (set or removed, with `in_the_open` for what the PC now knows), whole characters (new or changed, with `ties` to the PC), characters gone for good, places, plots, and the time in either direction. The code checks all of it. A fault in the state sends the answer back once, and then nothing changes; events that break a rule are dropped, and if none is left the page says "A little time passes."

**Hidden changes.** When the direction is to stay hidden (the call says so, or that part of the direction has the word "secretly"), telling words from it may not appear in any event, spoken line, look, or the place, unless they are already on the page. Characters never know that anything was changed. Asking for a secret makes something happen that brings it out; nobody just confesses.

**The PC.** What the direction states about the PC may be shown, no more than was written. A direction that only asks for the PC's words, thoughts or feelings comes back with "Cheat mode can't write what {name} says, thinks or feels. Only you do that. Write what should happen around {name}." A cheat can't kill the PC. All the checks below apply, and the Checker is told it was a cheat.

**Afterwards.** The direction stays in the story and in the download, labelled "Cheat mode". Earlier roll results against a changed character no longer bind. After any failure, until the result is on the page, **Take it back** undoes the whole cheat.

## Checks in code

**Bands:** integers, sorted, covering 1-20 with no gap or overlap; 3 to 5 of them; at least two tiers; as numbers rise, tier never falls and harm never rises; labels asked for at 60 characters and refused over 100, no quotation marks, none of `you say/tell/ask/shout/think/know/realise/feel/want/decide/believe/fear/hope`, and no hint words such as `secretly` or `unaware`. Death needs `danger` to be exact text from the visible scene and "die" in the label. Labels, reasons and the cost must also pass the blunt tier below, so they are results and never choices ("then back down and apologise"); a failing reason is dropped. An unchanged repeat needs a `cost`, and at least 2 fewer partial-or-success numbers than the stored earlier attempt (minimum 0; at 0 a list of failures only is allowed).

**GM:** only characters that are in the story or added in the same answer; new entries need fresh ids, a known place and no leaked secret; a field left null means nothing changed; time never goes back; facts are never edited; `dead` counts only if the rolled band's harm is `death`. An event that shares a run of 5 or more words with a fact's `truth`, or a character's `hidden`, `lie` reason or `truth`, is rejected, except inside a spoken line. A speech event holds only words said aloud: quotation marks that close and reopen, stage directions, narration and script lines ("Name: ...") go back once; after that only the leading spoken part is kept.

**World:** the title, place and PC are public. A place or PC that repeats a secret is sent back. A title that does, or that uses a telling word found only in the secrets, plots or their signs, is replaced by the place's name. A line in the opening that begins with "yes" or "no" to nobody is sent back once. Other answers to something the PC never said are the Checker's to report, in the opening and later (`pc_answered`).

**The PC rule**, on narrator and body blocks, the opening, and the GM's non-speech events:

1. Structure: the app prints the player's text itself, and no shape has a PC speaker.
2. Information: thoughts are never sent. An action that needs the PC to talk or sing without giving the words (a story, a joke, a song) goes back to the player: the Referee judges it, and `speech.js` catches the clear cases in English.
3. The prompts.
4. The Checker, a model call after the Writer. It judges meaning, so it works for indirect sentences, any language and any grammatical person. It returns the numbers of bad sentences, each with a reason: `pc_words`, `pc_thought`, `pc_feeling`, `pc_action`, `contradicts_result` or `judges`. In a spoken line only the `pc_` reasons count, because characters may judge and may be wrong.
5. Two tiers of text patterns in `pcrule.js`, both English only. The **blunt tier** holds near-certain breaks and always applies: "you" or the PC's name (in any case) deciding, thinking, speaking, gesturing or giving up; named emotions; "it occurs to you"; "she's lying". The **strict tier** flags far more, including innocent sentences, and is used only on the plain events shown when nothing else is left. Both allow what an open roll did to the PC ("You go down hard").
   What the player typed may be played out: for a Do, the movements that belong to it pass the blunt tier. Words, thoughts, feelings and choices never do, nor do deeds of their own such as paying, giving, drinking or striking, unless they were typed. One exception: after "get up out of the rug", kicking the rug off the PC's own legs is part of getting up. After "wait" or "listen" no movement passes. A show of feeling (tears, a laugh, a smile, a blush, a tight throat) needs to have been typed, even after "I am overcome"; only an outside cause such as smoke or cold makes it the body's. Finer cases, such as one step too many, are the Checker's to judge. A door that does not give is not a PC action.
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

Colours are in `app/css/app.css`: warm dark by default, paper by day, one gold accent. A test holds text and controls to a contrast of 4.5 to 1 in both. Literata for story text (18px, adjustable), Instrument Sans for controls, with good system fallbacks. Voices must differ by more than colour: speech has the name and quotation marks in bold; body is red italic with a label; PC words are in a dark block with quotation marks; actions are in a dark block without them; thoughts have a dashed outline and "Nobody in the story knows"; narrator is plain; a cheat direction is in a tinted box with a double border and the label "Cheat mode" (`#5A3672` on `#E9E1EF`).

**Setup,** one step per screen with Back, drafts saved: key (**Check key**), model (search, price, **Use this model**), world, then who to play (each on its own: **Write your own** or a ready-made one, in any mix; they fill in the later steps, and each keeps its own text, so switching loses nothing; neither step is in the demo), character (name required; body, skills, habits), past and world (may be left empty; the ways to begin are made from them), where it starts, style and tone, things to avoid and how much is written (**Begin**). Never cut long text silently. Never mention that someone will be lying.

**Where does it start?** A text box, **Let the gamemaster choose**, the ready-made world's own starts, and three made for this character by one small call. That call never blocks, and if it fails nothing is said.

**How much is written:** Short, Medium or Rich, also in the menu. On Medium a page is 150 to 300 words, talk 120 to 260, and the first page or a new place 300 to 450. A page far too short is sent back once.

**Play:** header with place, **Journal** and Menu; story; dock with the text box, **More**, **Think it** (dashed), **Do it** and **Say it**. **More** opens a tray with Continue, Something happens, Let time pass, Rewrite this page and Cheat mode. Buttons 48px high, off when empty. Text at least 16px so iOS doesn't zoom. Enter makes a new line. The dock sits above the keyboard (`visualViewport`), respects safe areas, and sending closes the keyboard. New text scrolls the player's last block to the top unless they scrolled away. No suggested lines, ever. **Undo** sits in the dock, so it is always on screen. The phone's Back button closes a menu page, the menu, the tray or the roll sheet, and steps back through the setup; with nothing open it leaves. Quotation marks the player typed are never doubled. A person who speaks twice in a row is named once.

**Journal:** You, People, Places, Story and World. It is built only from the page, the Keeper's notes and the player's own setup, so it holds no secret and no sign that there is one. **You** lists the things that matter and who has them now, people show what has changed since the last note, and each recent page has a line of its own. Lore, style and things to avoid can be edited there and count from the next turn.

**Gamemaster's notes** (menu, and the end of the Journal): what people hide, what is true, the plan and the plots. They open behind a spoiler warning, in groups: What is planned (open), What happens if nobody stops it, People, Places, The past and what is really true, Behind this world. Each entry stays covered until tapped, and people the PC hasn't met are not named outside. Looking is never sent anywhere. Most entries can be changed between pages, and a change counts from the next turn.

**Open roll:** a bottom sheet titled with the risky part of the player's own words (all of them if the Referee doesn't name an exact part), with the number box ("?" until rolled) beside them; both stay in view. Then the reasons, then one row per result. Row height grows with its chance; each row says "9 in 20". **Roll** stays pinned. There is no cancel; the sheet can shrink to a "Back to the roll" bar. The number spins briefly, the row is marked, then the line "14: Glances off" stays in the story.

**Waiting:** wording depends only on time and on which part of the opening is being made. The first wait shows where it starts and says "Making the places and the people in them." A turn says "The story continues…", at 12s "Still writing. This can take half a minute.", at 40s "Still writing." with **Stop waiting**. "Slower than usual." is said only when it takes a quarter longer than the longest of this story's last five waits. The player can draft but not send.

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

After an open roll, add "You still rolled 14." Handed-back text: "Write the exact words {name} says. No time has passed." / "Write what {name} does or tries. How it ends comes after." ("Only you decide how {name} reacts. Write what {name} does." after "I react") / "{name} doesn't have that." If the model refused or gave no usable answer and nothing is decided, **Take it back** is added. A failed opening offers **Back to setup**. A deleted story is never written back.

**Menu:** Thoughts (read-only), Gamemaster's notes, Stories (several, delete asks first), New story, How much is written, Look (Night or Day), Text size, Change key, Change model, Helper model, Download story as text (no key, no secrets). Saves are automatic, and it says clearing browser data deletes them.

**Death:** the last paragraph, then "{name} died here." The dock goes; **Read from the start** and **New story** remain. Never explain a hidden cause.

**Accessibility:** real buttons and labels, visible focus, 48px targets, each finished reply announced once, the sheet traps focus, reduced motion respected, usable at 200% zoom.

## Not built yet

Personality from the player's private thoughts affecting the body and the dice.
