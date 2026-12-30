// A scripted stand-in for a model, so the whole game can be seen and tested for free.
// It answers in the same shape as OpenRouter, so it goes through the same client, checks and screens.
// It recognises some words and otherwise lets the evening go on. No AI is involved.

import { GameError } from './errors.js';

export const DEMO_MODEL = { id: 'demo', name: 'Scripted demo', context: 0, structured: true, reasoning: null, priceIn: 0, priceOut: 0 };

export const DEMO_SETUP = {
  name: 'Ilse Roke',
  body: '29, about 50 kg, not strong. Wet through.',
  skills: 'Numbers, reading a contract, remembering who said what. Can swim a little.',
  habits: 'Counts things. Keeps her bag where she can see it.',
  past: 'She kept the books for the Aldern ferry company for six years. It closed in the spring owing people money, and she was the one who wrote the letters. She is on her way down the valley to her sister.',
  world: 'A cold river valley with one bad road. When the river is high, nobody crosses.',
  style: 'Plain and quiet, a little dry.',
  keepOut: 'Gore.',
};

const RIVER = 'the river is over its banks and moving fast';

const WORLD = {
  title: 'The Ferry Rest',
  time: 'Day 1, 21:00',
  place: {
    name: 'The Ferry Rest, kitchen',
    look: 'A low kitchen with a stone floor and one good lamp. The stove is at one end and the back-room door is at the other, with a new lock on it. Past the yard wall the river is over its banks and moving fast.',
    objects: ['coal bucket', 'long table', 'bread knife', 'spike of old bills', 'tea tin'],
  },
  pc: { look: 'A small woman in a soaked coat, with a bag held against her side.', items: ['bag', 'purse with nine crowns', 'pencil'], condition: 'Cold and wet, not hurt.' },
  facts: [
    { id: 'f1', truth: 'The roof over the back room is sound, because Oskar relaid all the slates in September.', known_by: ['mara', 'oskar'], signs: ['the boards over the door are dusty and dry', 'Oskar carries roofing nails'] },
    { id: 'f2', truth: 'The ferry company strongbox is under the bed in the back room, held against a debt of forty crowns.', known_by: ['mara'], signs: ['fresh scrapes on the flagstones', 'a bill with a blue ferry stamp'] },
    { id: 'f3', truth: 'A dealer called Harl is coming tonight to buy the strongbox without asking whose it is.', known_by: ['mara'], signs: ['a lantern on the yard gate', 'the good lamp moved to the window'] },
  ],
  npcs: [
    {
      id: 'mara', name: 'Mara Fenn', look: 'About fifty, with a grey plait pinned up and flour on one elbow.', honest: false,
      wants: 'To sell the box tonight and have the money before the baker calls.', should: 'She ought to ask the company first.',
      pressure: 'Changes the subject to supper, then gets short, then offers something smaller.',
      knows: ['The roof was mended (she watched it done)', 'The company never paid her (she has the bill)'],
      wrong_about_pc: 'Thinks Ilse was sent by the company, because of the stamped bag.',
      truth: 'She hid the box and locked the door so that no guest would trip over it.',
      lie: 'The back room leaks. She says it to keep everyone out until Harl has been.',
      voice: 'Short. Talks about the job in hand. Never says the word debt.', quirks: ['folds cloths in three', 'licks her thumb', 'counts bowls aloud'],
      trace_low: 'Mara folds the dishcloth in three, shakes it out and folds it again.',
      trace_middle: 'Mara has salted the soup twice since the door opened.',
      trace_high: 'Mara has stood the coal bucket against the back-room door, and walks the length of the kitchen when the stove wants feeding.',
      plan: 'Keep them by the stove until Harl has gone.', next: { at: 'Day 1, 21:28', action: 'Put the good lamp in the yard window.' },
    },
    {
      id: 'oskar', name: 'Oskar Lind', look: 'A very big man in a wet wool coat with one boot off. He takes up most of the bench.', honest: true,
      wants: 'To be paid for the slates, and to sleep somewhere dry.', should: 'He should not bring up money in front of a guest.',
      pressure: 'Goes quiet, then says it all at once.', knows: ['The slates are good (he laid them)', 'The post went under at four (he was there)'],
      wrong_about_pc: 'Thinks Ilse is a schoolteacher, because of the pencil.',
      truth: 'He did the work in September and has not been paid.', lie: null,
      voice: 'Slow and exact. Counts in days.', quirks: ['counts while wringing', 'eats corners first', 'talks to his boots'],
      trace_low: 'Oskar counts under his breath as he wrings the sock out, and stops at seven each time.',
      trace_middle: 'Oskar has not started his soup. He has moved the spoon from one side to the other.',
      trace_high: 'Oskar has a roofing nail pushed through his lapel, where another man might keep a pin.',
      plan: 'Wait for Mara to be alone and ask about his money.', next: { at: 'Day 1, 22:00', action: 'Ask Mara for a word outside.' },
    },
  ],
  thread: {
    question: 'Whose box is it to sell?',
    steps: [
      { id: 's1', at: 'Day 1, 21:12', event: "Harl's boy hangs a lantern on the gate.", stops_if: 'the box is found' },
      { id: 's2', at: 'Day 1, 21:28', event: 'Mara puts the lamp in the window.', stops_if: 'the box is found' },
      { id: 's3', at: 'Day 1, 21:48', event: 'A cart comes into the yard.', stops_if: 'the box is found' },
    ],
    ends_when: 'The box is sold, returned or found.',
  },
  opening: [
    { id: 'open.1', actor: 'world', type: 'sense', text: 'Rain runs down the kitchen window. Past the yard wall the river is over its banks and moving fast, and the ferry post has gone under.' },
    { id: 'open.2', actor: 'oskar', type: 'act', text: 'Oskar Lind has one boot off and is holding a wet sock to the oven door. He takes up most of the bench.' },
    { id: 'open.3', actor: 'mara', type: 'speech', text: "Back room's shut. Roof leaks. You can have the bench once he's off it." },
    { id: 'open.4', actor: 'oskar', type: 'speech', text: "I'm not off it yet." },
  ],
};

const W = (text) => ['world', 'sense', text];
const B = (text) => ['body', 'sense', text];
const M = (text) => ['mara', 'speech', text];
const O = (text) => ['oskar', 'speech', text];
const MA = (text) => ['mara', 'act', text];
const OA = (text) => ['oskar', 'act', text];
const T = (text) => ['tove', 'speech', text];
const TA = (text) => ['tove', 'act', text];

const STEPS = {
  s1: [W("A boy's face shows at the window, then the light of a lantern being hung on the gate."), M("That's only Harl's lad.")],
  s2: [MA('Mara moves the good lamp to the yard window. The table is darker for it.')],
  s3: [W('Wheels come into the yard and stop. Somebody out there is talking to a horse.'), M("That'll be the eggs.")],
};

// What people say back. Each list is used in order, then the evening goes on.
const TALK = [
  ['roof-oskar', /\b(roof|leak\w*|slates?|ceiling|drip\w*)\b/i, 'oskar', [
    [O('I did those slates. September. Four days, and it rained for three of them.'), M('That was the other side, Oskar.'), OA('Oskar turns the sock over to do the heel.')],
    [O("Ask Mara. It's her roof."), W('A coal drops in the stove.')],
  ]],
  ['roof', /\b(roof|leak\w*|slates?|ceiling|drip\w*)\b/i, null, [
    [MA('Mara scrapes the bottom of the pot and frowns at the spoon.'), M("It's the corner over the bed. You'd be lying there with a bowl on your chest.")],
    [M("Since the last big blow. There's a man coming about it."), O("It wasn't leaking when I left it."), M('You left it in September, Oskar.')],
    [M("I've said about the roof. Sit down before this burns.")],
  ]],
  ['harl', /\b(harl|lantern|lad|boy|eggs?|cart|horse|lamp)\b/i, null, [
    [M('Harl comes for eggs.'), O('In the dark?'), M("They're the same eggs.")],
    [O('He was here Thursday and all.'), M("People eat, Oskar.")],
  ]],
  ['box', /\b(box|strongbox|scrape\w*|scratch\w*|drag\w*|floor|bucket)\b/i, null, [
    [M("That's the coal. I can't lift it like I used to, so it gets dragged."), MA('Mara nudges the bucket straight with her foot.')],
    [M("If it's the floor that bothers you, there's a mop."), MA('Mara goes back to the bread.')],
  ]],
  ['company', /\b(ferry company|company|aldern|bookkeep\w*|books|ledgers?|letters?|bill|stamp|owed?|debt)\b/i, null, [
    [MA('Mara lays the ladle across the top of the pot.'), M("If they've sent you, you can tell them it's forty crowns. I've kept the bill.")],
    [O("They owed everyone. I've still got a docket for hay."), M('Nobody asked about your hay.')],
    [M("I'm not going through all that tonight. I've bread to see to.")],
  ]],
  ['truth', /\b(ly(?:ing|e)|lie[sd]?|liar|truth|honest\w*|hiding|hide|believe)\b/i, null, [
    [M("I've a pan burning and a man's foot in my oven. I haven't time for that."), O("It's only near the oven.")],
    [M("The baker's called me worse. Mind, that's hot behind you."), W('Fat spits on the hot plate, and the smell of onions gets stronger.')],
    [O("I'd leave it, miss. She's been up since four.")],
  ]],
  ['river', /\b(river|cross\w*|ferry|boat|rain\w*|weather|flood\w*|road|post)\b/i, null, [
    [O("Nobody's crossing. The post went under at four. I was stood next to it."), M('He was stood in it. Look at that sock.')],
    [O("Two days, if it stops now. It won't stop now."), B('Your coat has begun to drip on the flagstones, and the cuffs are cold.')],
    [O('My father crossed it in worse. We got the hat back.')],
  ]],
  ['names', /\b(hello|good evening|evening|my name|i'?m ilse|who are you|your names?|pleased)\b/i, null, [
    [M('Mara Fenn. Wipe your feet.'), O('Lind. Oskar. I move things. Turnips, this week.')],
    [O("We've done names."), MA('Mara counts out three bowls, looks at the pot and puts one of them back.')],
  ]],
  ['food', /\b(soup|supper|food|eat|hungry|bread|tea|drink|barley)\b/i, null, [
    [M("It's barley. It's caught a bit, so I'll give you off the top."), W('A bowl comes down the table with a thumbprint of soup on the rim.')],
    [M("There's bread under the cloth. Oskar's had the middle."), O('It was going spare.')],
  ]],
  ['pay', /\b(pay|crowns?|money|cost|price|how much|coins?)\b/i, null, [
    [M('Two crowns with supper. Three if you want to argue about it.')],
    [M('Put it in the tea tin. The lid sticks.'), OA('Oskar looks at the tin, and then at his boot.')],
    [O("Four days' slating I'm owed. I wasn't going to say it in front of you. Well. I've said it."), M('Eat your soup, Oskar.')],
  ]],
  ['help', /\b(help|carry|wash|peel|chop)\b/i, null, [
    [M('You can do those carrots. Leave the tops, the pig has them.'), W('The carrots are small and bent, with the mud still on.')],
    [M('Sit. I only end up doing it again after.')],
  ]],
  ['work', /\b(oskar|lind|turnips?|sock|boot|foot|teach\w*|school)\b/i, null, [
    [O("Forty sacks, and one wheel that wants to go left. I'll be off at six, if there's a road.")],
    [O('You teach, do you? You have the pencil for it.'), M('Leave her be and mind that sock.')],
    [O("My aunt had a stove like that. Worse soup, though."), M("There's nothing wrong with that soup.")],
  ]],
  ['kind', /\b(thanks?|thank you|sorry|please|kind)\b/i, null, [
    [M('Mm. Mind the bucket.')],
    [O("That's all right."), OA('Oskar shifts his boot a few inches along the hearth.')],
  ]],
];

const QUIET_TALK = [
  [M("You'll have to speak up. This lid rattles."), W('The lid lifts, spits and settles again.')],
  [O('Could be.'), W('The wind gets under the door and moves the mat.')],
  [MA('Mara counts spoons out loud, loses her place and starts again.'), M("Tell me when I've done the spoons.")],
  [O('I had an uncle like that.'), M('Everyone had an uncle like that.')],
  [M("I wouldn't know. I've been in this kitchen since five.")],
  [O('Ask me in the morning.'), B('Your feet have started to thaw, and they ache.')],
];

// Only once a cheat has brought her in.
const TOVE = [
  [T("One box, iron, property of the Aldern ferry company. That's all it says."), M('It says that, does it.')],
  [T("I'm in no hurry. The road's under water behind me."), O('Told you.')],
  [T('Is anybody using that cup?')],
];

const BED = {
  yes: [
    [M("There's a bed in the attic. Half a crown, and you'll have to duck."), MA('Mara takes a candle end out of the drawer and stands it on the table.')],
    [M("I've said the attic. Candle's on the table.")],
  ],
  partly: [
    [M("Let me get this soup off first. I can't think with a pan on."), B('The heat from the stove has reached your knees. Your wet hem is still cold.')],
    [M('After supper, I said.'), OA('Oskar tries the sock on. It steams.')],
  ],
  no: [
    [M("The bench. That's what there is."), O('I can shift up a bit.'), OA('Oskar shifts up a bit. It makes no difference to the bench.')],
    [M("You've had my answer. Pass me that cloth.")],
  ],
};

const DEEDS = [
  ['ceiling', /\b(ceiling|boards?|roof|up at)\b/i, [
    [W('The boards over the back-room door are dusty and dry. Someone has pencilled a row of egg counts on the frame.'), O('Mind your neck. I did that once and it was a week.')],
  ]],
  ['floor', /\b(floor|flagstones?|scrapes?|scratches|down at|bucket)\b/i, [
    [W('Four pale scrapes cross the flagstones and stop at the back-room door. The bucket beside it is half full of coal.'), M("You'll have black hands if you touch that.")],
  ]],
  ['bills', /\b(bills?|spike|papers?|tin)\b/i, [
    [W('The spike by the bread bin goes through thirty or so bills. The top one has a blue ferry stamp in the corner.'), MA('Mara reaches across for the salt.')],
  ]],
  ['door', /\b(back[- ]room|back door|door|lock|keyhole)\b/i, [
    [W('The door is old oak and the lock is new. There is brass dust on the floor under it.'), M('The privy is the other way, across the yard.')],
  ]],
  ['window', /\b(window|outside|river|look out|gate)\b/i, [
    [W('The glass is wet on one side and greasy on the other. Beyond the yard wall the water is brown and very loud.'), B('Cold comes off the pane onto your face.')],
  ]],
  ['yard', /\b(yard|leave|go out|walk out|privy|pump|stable)\b/i, [
    [W('The yard is ankle deep by the pump. Rain comes sideways off the stable roof.'), B('Water runs down inside your collar.'), M("Shut that, you're letting the heat out.")],
    [W('A turnip has got loose from the cart and is floating against the step.'), O("That'll be one of mine.")],
  ]],
  ['stove', /\b(stove|warm|fire|heat|dry|coat|oven|hearth)\b/i, [
    [B('The heat comes through your wet sleeves and makes them steam. Your fingertips sting.'), M("Don't hang that over the soup.")],
    [OA('Oskar moves his sock along the rail to make room.'), B('Your back is still cold, and your shins are too hot.')],
  ]],
  ['sit', /\b(sit|bench|chair|stool|rest|lie down|sleep)\b/i, [
    [O('Watch that end. It tips.'), B('The bench is warm where he has been sitting.')],
    [MA('Mara wipes the table around your elbows.')],
  ]],
  ['eat', /\b(eat|soup|bread|drink|sip|bowl|spoon)\b/i, [
    [W('The soup is hot and mostly barley.'), B('It burns the roof of your mouth. After that your stomach begins to warm.')],
    [W('The bread is yesterday’s, and good with salt.'), O('Corners are the best bit.')],
  ]],
  ['help', /\b(help|carrots?|peel|chop|wash|stir|wipe|clean)\b/i, [
    [MA('Mara takes the first carrot back and does it again, thinner.'), M('Like that. They cook quicker.')],
    [M("That'll do. You've earned the end of the loaf.")],
  ]],
  ['pay', /\b(pay|coins?|crowns?|money|purse)\b/i, [
    [MA('Mara drops the coins in the tea tin without counting them.'), M("That's supper. The bench is free.")],
  ]],
  ['knife', /\b(knife|poker|ladle|pan|pot)\b/i, [
    [W('It is heavier than it looks, and the handle is sticky with old flour.'), M('That goes back where it was.')],
  ]],
  ['look', /\b(look|search|examine|inspect|around)\b/i, [
    [W('Wet coats hang over the stove rail. By the bread bin there is a spike of old bills, and the clock above it says ten past four.'), O("It's stopped, that clock.")],
    [W('Four pale scrapes cross the flagstones and end at the back-room door.'), MA('Mara wipes a clean bit of the table.')],
  ]],
  ['wait', /\b(wait|listen|nothing|stay|stand|quiet)\b/i, [
    [W('The rain gets heavier, then settles. Behind the wall a gutter is running over.'), O("That's the gutter, that is.")],
    [W('For a while there is only the pot, and Oskar breathing through his nose.'), B('Your shoulders ache from the bag.')],
  ]],
  ['gesture', /\b(nod|smile|shrug|wave|bow|laugh)\b/i, [
    [OA('Oskar nods back, a bit late.')],
    [M('Sit down if you like. It costs no more.')],
  ]],
];

const QUIET_DEEDS = [
  [W('The kettle lid lifts and drops back. Nobody looks round.')],
  [MA('Mara goes by with a stack of bowls and puts them down where there is space.'), M('Mind yourself.')],
  [OA('Oskar tries the sock on, takes it off and hangs it up again.'), B('A drip from your hair runs down behind one ear.')],
  [W('The lamp smokes, and Mara turns it down with a wet thumb.'), O('Wants a new wick, that.')],
  [M("There's a draught. There's always a draught."), W('The mat by the yard door has a dark edge where the water gets in.')],
];

const MORE = {
  mara: {
    low: ['Mara licks her thumb before she picks anything up, even the kettle.', 'Mara hums the same four notes and never gets to the fifth.'],
    middle: ['Mara has put three bowls out, looked at them and put one back.', 'Mara has a pencil behind one ear and is looking for a pencil.'],
    high: ["There is lamp oil on Mara's cuff, still wet enough to shine.", 'Mara has a small new key on the string with the old ones.'],
  },
  oskar: {
    low: ['Oskar breaks his bread into squares and eats the corners first.', 'Oskar says good evening to his boot before he sets it down.'],
    middle: ['Oskar keeps one hand flat on his coat pocket, where a folded paper sticks out.', 'Oskar has looked at the tea tin more often than at the food.'],
    high: ['Oskar’s good boot has slate dust in the seam, grey and very fine.', 'The paper in Oskar’s pocket is a list of days, with a line drawn under them.'],
  },
};
const BESIDE = [
  [W('The soup has come down to a slow boil.')],
  [O('Is there more salt?'), M('There is not.')],
  [W('A gust rattles the window in its frame.')],
  [M("Somebody's left that gate on the latch.")],
];

const band = (from, to, label, tier, harm = 'none') => ({ from, to, label, tier, harm });

// Open rolls: the results, and what follows each of them.
const ROLLS = {
  river: {
    target: null, danger: RIVER, why: ['The water is fast and close to freezing', 'A wet coat drags', 'There is no rope and no boat'],
    bands: [band(1, 10, 'The current takes you under and you die', 'fail', 'death'), band(11, 16, 'The river throws you back with a wrenched knee', 'fail', 'hurt'),
      band(17, 19, 'You get back to the bank without your bag', 'partial'), band(20, 20, 'You reach the old mooring post and hold on', 'success')],
    then: [
      [W('The water is very cold. Upstream the kitchen window is still lit, and then it is too far off to see.')],
      [B("Your left knee won't straighten and you can't feel your hands. There is grit in your teeth."), OA('Oskar has come down to the yard wall with the lamp. He holds the gate open.'), O("Come in. It'll still be there tomorrow.")],
      [W('The bag turns over twice in the brown water and is gone.'), B('Your teeth are knocking together.'), M('Get in here. Get that coat off.')],
      [W('The post is slimy and leans with the water. The bank is ten feet back.'), OA('Oskar hooks the strap of the bag with a boathook and pulls until there is mud underfoot.'), O('That was a stupid post to pick.')],
    ],
  },
  punchOskar: {
    target: 'oskar', why: ['He is more than twice your weight', 'The wet coat is as thick as a blanket', 'The floor by the bench is slippery'],
    bands: [band(1, 5, 'Your fist meets his elbow and your knuckles split', 'fail', 'hurt'), band(6, 13, 'You miss and the stool goes over', 'fail'),
      band(14, 19, 'It lands on his arm and hardly moves him', 'partial'), band(20, 20, 'It catches his lip and his head goes back', 'success')],
    then: [
      [OA('Oskar rubs his elbow and looks at it.'), B('Two of your knuckles are split. They sting where the air gets to them.'), O('What was that for.'), M('Not in here. Not with the pot on.')],
      [W('The stool rolls under the table. Soup slops over the side of the pot.'), O('Sit down before you hurt yourself.')],
      [OA('Oskar puts one hand out flat and leaves it there.'), O("I've only been sat here. I've been sat here with my sock."), B('Your wrist aches where it bent.')],
      [W('There is blood on Oskar’s lip. He touches it and wipes his thumb on the sock.'), M('Out in the yard, the pair of you.'), O("I'm not going in the yard. I've one boot on.")],
    ],
  },
  punchMara: {
    target: 'mara', why: ['She has a table to keep between you', 'There is a hot pot in the way', 'Oskar is within reach of you'],
    bands: [band(1, 5, 'You catch the pot and scald your wrist', 'fail', 'hurt'), band(6, 13, 'She steps back and you hit the shelf', 'fail'),
      band(14, 19, 'It catches her shoulder and knocks her into the shelf', 'partial'), band(20, 20, 'It lands on her cheek and she drops the ladle', 'success')],
    then: [
      [B('The skin on your wrist is red and very hot.'), W('Barley runs across the stove top and starts to smoke.'), M("That was everybody's supper.")],
      [W('Two jars come off the shelf. One of them breaks.'), OA('Oskar is up, in one boot, between the table and the stove.'), O('No. Come on, now.')],
      [MA('Mara holds the shelf with one hand and her shoulder with the other.'), M("You can sleep in the stable. I don't care how wet it is.")],
      [W('The ladle goes under the stove. Mara holds the edge of the table and looks for it.'), O("That's enough. That's enough of that.")],
    ],
  },
  force: {
    target: null, why: ['The door is old oak', 'The lock is new', 'There is no room for a run at it'],
    bands: [band(1, 8, 'The frame holds and your shoulder takes it', 'fail', 'hurt'), band(9, 16, 'The door holds and they both get up', 'fail'),
      band(17, 19, 'One screw in the lock plate works loose', 'partial'), band(20, 20, "The door gives a finger's width", 'success')],
    then: [
      [B("Your shoulder has gone hot, and the arm won't lift above your chest."), M("That's a door. You pay for doors.")],
      [MA('Mara has come round the table and is standing by the coal bucket.'), M("You've had a long day. Sit down."), O('She means it about doors.')],
      [W('A screw rolls across the flagstones and stops by the bucket. The lock plate sits a little crooked.'), M('Oskar, shift that bench across.'), O("I've one boot on.")],
      [W('Through the gap there is the corner of a made-up bed and a strip of dry floor. The air smells of lamp oil.'), MA('Mara gets a hand to the door and pulls it to.'), M('Shut it. Leave it shut, please.')],
    ],
  },
  peek: {
    target: null, why: ['Mara has her back to that end', 'Oskar is facing it', 'The flagstones are quiet to walk on'],
    bands: [band(1, 6, 'The handle rattles and they both look round', 'fail'), band(7, 13, 'You reach the door and Mara gets there too', 'partial'),
      band(14, 20, 'You get a look through the keyhole', 'success')],
    then: [
      [M("It's locked. That's so nobody gets dripped on."), W('The handle is new as well, and still has a smear of grease on it.')],
      [MA('Mara has an empty bucket in her hand. She sets it down by the door.'), M("If it's the privy you want, it's across the yard.")],
      [W('Through the keyhole there is the end of a bed and a strip of dry floorboard. The rest is dark.'), O('Lost something, have you.')],
    ],
  },
  bill: {
    target: null, why: ['The spike stands an arm’s length from Mara', 'Paper tears', 'Both of them are busy'],
    bands: [band(1, 6, 'The spike tips and the bills go everywhere', 'fail'), band(7, 13, 'You get the wrong one, a bill for candles', 'partial'),
      band(14, 20, 'You get the top bill into your pocket', 'success')],
    then: [
      [W('Bills slide across the table and into the flour.'), M('Leave them. Leave them, I had those in order.')],
      [W('It is for two dozen candles, and it has been paid.'), OA('Oskar passes the salt to nobody in particular.')],
      [W('The bill has a blue ferry stamp. It is for forty crowns, and it is dated in March.'), MA('Mara feels along the shelf for the pepper.')],
    ],
  },
  push: {
    target: 'oskar', why: ['He is more than twice your weight', 'He is sitting down', 'Wet wool is hard to hold'],
    bands: [band(1, 6, 'He stays put and you go down on one knee', 'fail', 'hurt'), band(7, 14, 'Your grip slips on the wet wool', 'fail'),
      band(15, 20, "He shifts a hand's width along the bench", 'partial')],
    then: [
      [B('Your kneecap has found the edge of a flagstone, and it throbs.'), O('Careful. That floor wants sanding.')],
      [OA('Oskar looks at his sleeve and straightens it.'), O('There are easier coats to pull.')],
      [W('The bench squeals on the stone.'), O("If you want the warm end, it's yours. You could say.")],
    ],
  },
};
const AGAIN = {
  fail: [B('Your arms are heavy now, and slower than they were.'), M("That's enough. I mean it.")],
  partial: [W('The lamp swings on its hook.'), O("You'll be at that all night.")],
  success: [M('Fine. Now sit.'), W('Mara puts the lid on the pot and leans on it.')],
};

// ---- Working out what the player typed ----

function rollFor(t) {
  if (/\b(swim|cross|wade|jump|dive|go|walk|run)\b.*\b(river|water)\b/i.test(t)) return 'river';
  if (/\b(punch|hit|slap|kick|strike|stab|attack|headbutt|swing at)\b/i.test(t) && !/\b(punch|hit|slap|kick|strike|stab|attack)\b[^.,]*\bdoor\b/i.test(t)) return /\b(mara|her|woman)\b/i.test(t) && !/\b(oskar|him)\b/i.test(t) ? 'punchMara' : 'punchOskar';
  if (/\b(force|break|kick|shoulder|smash|ram|barge|charge|throw myself|push|pry|prise|pick)\b.*\b(door|lock)\b/i.test(t)) return 'force';
  if (/\b(sneak|slip|creep|try|open|turn|keyhole|peek|peer)\b.*\b(door|handle|back[- ]room|keyhole)\b/i.test(t)) return 'peek';
  if (/\b(take|steal|grab|snatch|pocket|slip)\b.*\b(bills?|papers?|spike)\b/i.test(t)) return 'bill';
  if (/\b(shove|push|grab|pull|drag|wrestle|tackle|trip)\b.*\b(oskar|him|mara|her|man)\b/i.test(t)) return /\b(mara|her)\b/i.test(t) ? 'punchMara' : 'push';
  return null;
}
const STUDY = /\b(watch|study|read|observe|scrutini[sz]e|size up|look (?:closely|carefully|hard) at|(?:see|tell|work out|judge) (?:if|whether|what)|lying|is (?:she|he) (?:honest|hiding)|truth|face)\b/i;
const TELLING = '(?:try to |then )?(?:ask|tell|convince|persuade|talk|explain|apologi[sz]e|thank|greet|beg|warn|threaten|bargain|flirt|chat|lie)s?\\b(?=.*\\b(?:her|him|them|mara|oskar|everyone)\\b)';
const SUMMARY = { do: new RegExp(`^(?:(?:i|ilse) )?${TELLING}`, 'i'), say: new RegExp(`^(?:i|ilse) ${TELLING}(?!.*(?:\\byou\\b|, *(?:mara|oskar)))`, 'i') };
const RESULT_ONLY = /^(?:he|she|they|mara|oskar)\s+(?:dies|dies\.|drops dead|falls|agrees|gives up|confesses|lets|tells)\b/i;
const NOT_CARRIED = /\b(?:my|a|the|out)\s+(?:gun|pistol|revolver|sword|axe|dagger|crowbar|rope|lockpicks?|torch|rifle|bow)\b/i;
const ASKS_ROOM = /\b(?:room|bed|attic|sleep|stay|lodging|night|key)\b/i;

const said = (input) => input.player_says ?? input.player_does ?? '';
const personIn = (t) => (/\b(oskar|lind|him|he|man|carter)\b/i.test(t) && !/\b(mara|her|she)\b/i.test(t) ? 'oskar' : 'mara');

/** The same results with some of the good numbers moved to the mildest failure. */
function harder(bands, fewer) {
  const size = bands.map((b) => b.to - b.from + 1);
  const mild = bands.findLastIndex((b) => b.tier === 'fail');
  for (let k = 0; k < fewer; k += 1) {
    let best = -1;
    bands.forEach((b, i) => { if (b.tier !== 'fail' && size[i] > 0 && (best < 0 || size[i] > size[best])) best = i; });
    if (best < 0) break;
    size[best] -= 1;
    size[mild] += 1;
  }
  let at = 1;
  return bands.map((b, i) => { const from = at; at += size[i]; return { ...b, from, to: at - 1 }; }).filter((b) => b.to >= b.from);
}

function referee(d) {
  const say = 'player_says' in d.input;
  const t = said(d.input);
  const out = { verdict: 'no_roll', kind: 'act', attempt: t, target: null, danger: null, repeat: false, changed: null, cost: null, why: [], bands: [] };
  const spoken = /["“]/.test(t);
  if (!spoken && SUMMARY[say ? 'say' : 'do'].test(t)) return { ...out, verdict: 'needs_words' };
  if (!say && RESULT_ONLY.test(t)) return { ...out, verdict: 'needs_attempt' };
  if (!say && NOT_CARRIED.test(t)) return { ...out, verdict: 'not_there' };
  const before = (kind, attempt) => d.earlier_attempts.some((a) => a.kind === kind && (!attempt || a.attempt === attempt));
  if (say) {
    if (ASKS_ROOM.test(t) && !/\b(?:oskar|roof|leak\w*)\b/i.test(t)) return { ...out, verdict: 'roll', kind: 'persuade', attempt: 'ask for a bed', target: 'mara', repeat: before('persuade') };
    return out;
  }
  const id = rollFor(t);
  if (id) {
    const r = ROLLS[id];
    const good = (list) => list.reduce((n, b) => n + (b.tier === 'fail' ? 0 : b.to - b.from + 1), 0);
    const earlier = d.earlier_attempts.filter((a) => a.kind === 'act' && a.attempt === id);
    const repeat = earlier.length > 0;
    const bands = repeat ? harder(r.bands, good(r.bands) - (earlier.at(-1).good_numbers - 2)) : r.bands;
    if (good(bands) < 1 || bands.length < 3) return { ...out, attempt: id }; // nothing good is left to roll
    return { ...out, verdict: 'roll', attempt: id, target: r.target, danger: r.danger || null, why: r.why, bands, repeat, cost: repeat ? 'More noise, and they are both watching now' : null };
  }
  if (STUDY.test(t) && !/\b(window|river|door|floor|ceiling|room|bills?)\b/i.test(t)) {
    const target = personIn(t);
    return { ...out, verdict: 'roll', kind: 'read', attempt: `study ${target}`, target, repeat: d.earlier_attempts.some((a) => a.kind === 'read' && a.player_does === t) };
  }
  return out;
}

function later(time, minutes) {
  const [day, hour, minute] = time.match(/\d+/g).map(Number);
  const all = (day * 24 + hour) * 60 + minute + minutes;
  const two = (n) => String(n).padStart(2, '0');
  return `Day ${Math.floor(all / 1440)}, ${two(Math.floor(all / 60) % 24)}:${two(all % 60)}`;
}

function gm(d) {
  const t = said(d.input);
  const say = 'player_says' in d.input;
  const marks = [];
  const count = (key) => d.marks.filter((m) => m.startsWith(`${key}#`)).length;
  const pick = (key, list, quiet) => {
    const n = count(key);
    if (n >= list.length && quiet) return null;
    marks.push(`${key}#${n}`);
    return list[n % list.length];
  };
  const items = [...d.pc.items];
  let { condition } = d.pc;
  let events;
  const id = !say && d.rolled ? rollFor(t) : null;
  if (id) {
    const r = ROLLS[id];
    const i = r.bands.findIndex((b) => b.label === d.rolled.result);
    const seen = count(`roll-${id}-${i}`);
    marks.push(`roll-${id}-${i}#${seen}`);
    events = seen ? AGAIN[d.rolled.tier] : r.then[i];
    if (d.rolled.harm === 'hurt') condition = `Hurt: ${d.rolled.result.toLowerCase()}.`;
    if (id === 'river' && i === 2) items.splice(items.indexOf('bag') >>> 0, 1);
    if (id === 'bill' && i === 2) items.push('ferry bill for forty crowns');
  } else if (!say && !d.lean && !d.READING && rollFor(t)) {
    events = AGAIN.fail; // tried too often: no roll can help now
  } else if (d.READING) {
    const { character, tier } = d.READING;
    const detail = d.READING.detail || pick(`more-${character}-${tier}`, MORE[character][tier]);
    events = [[character, 'act', detail], ...pick('beside', BESIDE)];
  } else if (d.lean) {
    events = pick(`bed-${d.lean.lean}`, BED[d.lean.lean]);
  } else {
    const talk = say || /["“]/.test(t);
    if (talk && /\b(tove|aker|bailiff)\b/i.test(t) && d.characters.some((c) => c.id === 'tove' && c.present)) events = pick('say-tove', TOVE);
    const to = /\b(oskar|lind)\b/i.test(t) ? 'oskar' : 'mara';
    const options = talk ? TALK.filter((x) => !x[2] || x[2] === to).map(([key, match, , list]) => [key, match, list]) : DEEDS;
    for (const [key, match, list] of options) {
      if (events) break;
      if (match.test(t)) events = pick(`${talk ? 'say' : 'do'}-${key}`, list, true);
    }
    events ||= talk ? pick('quiet-say', QUIET_TALK) : pick('quiet-do', QUIET_DEEDS);
  }
  const time = later(d.time, 4);
  const due = d.rolled?.harm === 'death' ? [] : d.steps_due.map((s) => s.id).slice(0, 1);
  const extra = due.flatMap((s) => STEPS[s]);
  const all = [...events.slice(0, 5 - extra.length), ...extra];
  const n = d.marks.length + 1;
  return {
    npcs: [
      { id: 'mara', hidden: 'She wants the yard kept clear until the cart has been and gone.', cause: 'calculation', present: true, plan: 'Keep them by the stove.', next: { at: 'Day 1, 21:48', action: 'Meet Harl.' }, thinks_of_pc: 'Company, by the look of the bag.', remember: say && /\b(lie|lying|liar|sorry|promise)\b/i.test(t) ? [`The guest said: ${t}`] : [] },
      { id: 'oskar', hidden: 'He means to bring up his wages once the soup is served.', cause: 'none', present: true, plan: 'Wait.', next: { at: 'Day 1, 22:00', action: 'Ask Mara for a word.' }, thinks_of_pc: 'A teacher.', remember: [] },
    ],
    events: all.map(([actor, type, text], i) => ({ id: `t${n}.${i + 1}`, actor, type, text })),
    time, steps_done: due, new_marks: marks, used_marks: [],
    pc: { condition, items, dead: d.rolled?.harm === 'death' },
    scene: 'The kitchen, with everyone still in it.', something_changed: true,
  };
}

// ---- Cheat mode ----

const TOVE_AKER = {
  id: 'tove', name: 'Tove Aker', look: 'A narrow woman of about sixty in a black oilskin, with a satchel buckled under it.', honest: true,
  wants: 'To find the ferry company box, write it down and sleep indoors.', should: 'She should not take a drink from anyone on her list.', pressure: 'Reads the paper out again, more slowly.',
  knows: ['The company owes eleven people (she has the list)', 'A box was not in the office when they opened it (she was there)'], wrong_about_pc: 'Takes Ilse for a daughter of the house, because she is by the stove.',
  truth: 'The court sent her for the box. Nobody told her where it is.', lie: null, voice: 'Polite and exact. Says the office, never I, when it is about work.', quirks: ['dries her spectacles on whatever is nearest', 'asks for a chair before anything else', 'writes the time down'],
  trace_low: 'Tove Aker dries her spectacles on the tablecloth and holds them up to the lamp.', trace_middle: 'Tove Aker has eaten all of her bread and folded the cloth around nothing.', trace_high: 'There is a line in Tove Aker’s notebook that has been written twice.',
  plan: 'Look at every room once she is dry.', next: { at: 'Day 1, 22:10', action: 'Ask to see the back room.' }, ties: 'A stranger to the PC. Has met Mara once, at the mill.',
};
const FAMILY = 'grandmother|grandfather|stepmother|stepfather|mother|father|sister|brother|aunt|uncle|cousin|niece|nephew|daughter|son|wife|husband|friend|neighbour|godmother|godfather';
const ASKS_PC = /\b(?:make|have|let)\s+(?:me|ilse)\s+(?:say|tell|ask|think|feel|want|believe|apologi[sz]e|decide|love|hate|trust|forgive|agree|cry|smile|nod)\b|^(?:i|ilse)\s+(?:says?|thinks?|feels?|decides?|apologi[sz]es?)\b/i;

/** A few directions, answered by hand. Anything else is honestly turned down. */
function cheat(d) {
  const t = d.cheat_direction;
  const n = d.marks.length + 1;
  const { look, condition, items } = d.pc;
  const done = (events, over = {}) => ({
    verdict: 'done', keep_hidden: false, time: later(d.time, 2), new_place: [], pc: { look, condition, items },
    facts_set: [], facts_removed: [], people_set: [], people_gone: [], npcs: [], new_thread: [], steps_done: [],
    events: events.map(([actor, type, text], i) => ({ id: `c${n}.${i + 1}`, actor, type, text })),
    new_marks: [`cheat#${n}`], used_marks: [], scene: d.scene, ...over,
  });
  if (ASKS_PC.test(t)) return done([], { verdict: 'only_the_pc' });

  if (/\b(?:morning|dawn|daybreak|tomorrow|next day)\b/i.test(t)) {
    const [day, hour] = d.time.match(/\d+/g).map(Number);
    return done([
      W('Grey light comes in at the kitchen window. The rain has stopped, and the river is still loud past the yard wall.'),
      MA('Mara rakes out the stove and lays new sticks.'), O("My sock's dry."), B('Your neck is stiff down one side, and your cuffs have dried hard.'),
    ], {
      time: `Day ${hour < 6 ? day : day + 1}, 06:40`, steps_done: d.thread.steps.map((s) => s.id), pc: { look: look.replace('soaked', 'creased'), condition: 'Dry, and stiff from the night.', items },
      facts_set: [{ id: 'f3', truth: 'Harl came with a cart in the night and has not paid for the strongbox yet.', known_by: ['mara'], signs: ['cart tracks in the yard mud', 'the good lamp is back on its hook'], in_the_open: false }],
      scene: 'The kitchen, early, with the stove being lit.',
    });
  }

  const who = /\boskar\b/i.test(t) ? 'oskar' : /\bmara\b/i.test(t) ? 'mara' : null;
  const tie = new RegExp(`\\b(?:my|ilse['’]?s)\\s+(?:\\p{L}+\\s+)?(${FAMILY})\\b`, 'iu').exec(t)?.[1].toLowerCase();
  if (who && tie) {
    const secret = /\bsecret(?:ly)?\b|\bnobody knows\b|\bwithout (?:me|anyone) knowing\b|\bhidden\b/i.test(t);
    const { hidden, cause, present, thinks_of_pc: _, remember, tracesGiven, ...person } = d.characters.find((c) => c.id === who);
    const name = person.name.split(' ')[0];
    const truth = `${person.name} is the ${tie} of ${d.character.name}.`;
    const quiet = { mara: [W('The kettle lid lifts and drops back.'), MA('Mara moves the kettle off the heat with a cloth.')], oskar: [OA('Oskar turns the sock over and hangs it back up.')] };
    const known = { mara: [M("You might have written first. I'd have kept the good bread back."), MA('Mara gets the blue bowl down from the top shelf.')], oskar: [OA('Oskar shoves his coat along the bench to make a space.'), O("You've not changed. You were always wet.")] };
    return done((secret ? quiet : known)[who], {
      keep_hidden: secret,
      facts_set: [{ id: 'tie', truth, known_by: [who], signs: ['a pencilled name inside a cupboard door', `${name} knows how the coat fastens`], in_the_open: !secret }],
      people_set: [{ ...person, knows: [...person.knows, truth], ties: `${truth} ${secret ? 'Has told nobody.' : 'They both know it.'}`, wrong_about_pc: secret ? person.wrong_about_pc : 'Thinks she has come to stay.' }],
      npcs: [{ id: who, hidden: secret ? 'Knows that this is family and has not said so.' : 'Is glad to see family, and worried about the beds.', cause: secret ? 'fear' : 'none', present: true, plan: person.plan, next: person.next, thinks_of_pc: 'Family.', remember: [] }],
    });
  }

  if (/\b(?:bailiff|officer|constable|stranger|visitor|guest|someone|somebody)\b/i.test(t) && /\b(?:arriv\w*|com(?:e|es|ing)|turn\w*|show\w*|knock\w*|walk\w*|enter\w*|visit\w*|appear\w*|bring|here)\b/i.test(t)) {
    if (d.characters.some((c) => c.id === 'tove')) return done([TA('Tove Aker comes back in from the yard and wipes her boots twice.'), T("It's no better out there.")]);
    return done([
      W('Somebody knocks at the yard door, twice, and then opens it.'), TA('Tove Aker stands on the mat in a black oilskin and lets the water run off her.'),
      T("Bailiff's office. I'm looking for a Mrs Fenn, and the office would like to do it sitting down."), M("It's Fenn. There's no Mrs."),
    ], { people_set: [TOVE_AKER], scene: 'The kitchen, with Tove Aker on the mat.' });
  }
  throw new GameError('demo');
}

/** The scripted events are already written as prose, so the writer only sorts them into blocks. */
function writer(d) {
  const blocks = [];
  let last = null;
  for (const e of d.events) {
    if (e.type === 'speech') blocks.push({ kind: 'npc', ref: e.id, text: '' });
    else if (e.actor === 'body') blocks.push({ kind: 'body', ref: null, text: e.text });
    else if (blocks.at(-1)?.kind === 'narrator' && last === e.actor) blocks.at(-1).text += ` ${e.text}`;
    else blocks.push({ kind: 'narrator', ref: null, text: e.text });
    last = e.actor;
  }
  return { blocks };
}

/** The scripted lines were checked by hand, so the demo's Checker has nothing to report. */
const checker = () => ({ bad: [] });

const ANSWERS = { world: () => WORLD, referee, gm, cheat, writer, checker };

export function demoAnswer(role, data) { return ANSWERS[role](data); }

/** A stand-in for fetch that answers in OpenRouter's shape and never uses the network. */
export function demoFetch(delay = 450) {
  return async (url, { body, signal } = {}) => {
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, delay);
      signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
    });
    const ask = JSON.parse(body);
    const role = ask.response_format.json_schema.name;
    const text = ask.messages.at(-1).content;
    const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const answer = JSON.stringify(demoAnswer(role, data));
    return new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: answer } }] }), { status: 200 });
  };
}
