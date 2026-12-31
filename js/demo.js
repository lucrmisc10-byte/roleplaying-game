// A scripted stand-in for a model, so the whole game can be seen and tested for free.
// It answers in the same shape as OpenRouter, so it goes through the same client, checks and screens.
// It recognises some words and otherwise lets the evening go on. No AI is involved.

import { GameError } from './errors.js';

export const DEMO_MODEL = { id: 'demo', name: 'Scripted demo', context: 0, structured: true, reasoning: null, priceIn: 0, priceOut: 0, brief: true }; // brief: its pages were written in advance, so none is sent back for being short

export const DEMO_SETUP = {
  name: 'Ilse Roke',
  body: '29, about 50 kg, not strong. Wet through.',
  skills: 'Numbers, reading a contract, remembering who said what. Can swim a little.',
  habits: 'Counts things. Keeps her bag where she can see it.',
  past: 'She kept the books for the Aldern ferry company for six years. It closed in the spring owing people money, and she was the one who wrote the letters. She is on her way down the valley to her sister.',
  world: 'A cold river valley with one bad road. When the river is high, nobody crosses.',
  style: 'Plain and quiet, a little dry.',
  keepOut: 'Gore.',
  start: 'In the kitchen of the Ferry Rest, an inn by the river, after dark. She has just come in out of the rain.',
};

const RIVER = 'the river is over its banks and moving fast';

const WORLD = {
  title: 'The Ferry Rest',
  time: 'Day 1, 21:00',
  places: [
    {
      id: 'kitchen', name: 'The Ferry Rest, kitchen', near: ['yard', 'attic', 'backroom'], pc_knows: true,
      look: 'A low kitchen with a stone floor and one good lamp. The stove is at one end and the back-room door is at the other, with a new lock on it. Past the yard wall the river is over its banks and moving fast.',
      objects: ['coal bucket', 'long table', 'bread knife', 'spike of old bills', 'tea tin'],
    },
    { id: 'yard', name: 'The yard', near: ['kitchen', 'stable'], pc_knows: true, look: 'A square of mud and cobbles with a pump in the middle, a stable across from the kitchen door and a gate that will not latch. Past the wall the river is over its banks and moving fast.', objects: ['pump', 'gate', 'stack of slates'] },
    { id: 'attic', name: 'The attic', near: ['kitchen'], pc_knows: true, look: 'Two beds under the slope of the roof, with one candle between them.', objects: ['two beds', 'a trunk', 'candle'] },
    { id: 'backroom', name: 'The back room', near: ['kitchen'], pc_knows: true, look: 'A narrow room with a made-up bed, one shelf and no window.', objects: ['bed', 'shelf'] },
  ],
  start_at: 'kitchen',
  pc: { look: 'A small woman in a soaked coat, with a bag held against her side.', items: ['bag', 'purse with nine crowns', 'pencil'], condition: 'Cold and wet, not hurt.' },
  trouble: 'Mara holds a strongbox that belongs to the closed ferry company, against forty crowns it owes her, and a dealer is coming tonight to buy it. If nothing stops it, the box is gone by midnight.',
  facts: [
    { id: 'f1', truth: 'The roof over the back room is sound, because Oskar relaid all the slates in September.', known_by: ['mara', 'oskar'], signs: ['the boards over the door are dusty and dry', 'Oskar carries roofing nails'] },
    { id: 'f2', truth: 'The ferry company strongbox is under the bed in the back room, held against a debt of forty crowns.', known_by: ['mara'], signs: ['fresh scrapes on the flagstones', 'a bill with a blue ferry stamp'] },
    { id: 'f3', truth: 'A dealer called Harl is coming tonight to buy the strongbox without asking whose it is.', known_by: ['mara'], signs: ['a lantern on the yard gate', 'the good lamp moved to the window'] },
  ],
  npcs: [
    {
      id: 'mara', name: 'Mara Fenn', called: 'the landlady', pc_knows_name: true, at: 'kitchen', ties: 'Owes Oskar for four days of work. Sells to Harl.', look: 'About fifty, with a grey plait pinned up and flour on one elbow.', honest: false, nature: "Brisk, and kinder than she sounds. Can't watch anyone do a job badly.", keeps: "She has started to need spectacles for the bills, and hasn't told anyone.",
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
      id: 'oskar', name: 'Oskar Lind', called: 'the big man on the bench', pc_knows_name: true, at: 'kitchen', ties: 'Did a job for Mara in September. Has offered Signe Holm a seat on his cart.', look: 'A very big man in a wet wool coat with one boot off. He takes up most of the bench.', honest: true, nature: "Patient and literal. Says the awkward thing last, and then all of it.", keeps: "He can't write more than his name, and has somebody else make out his dockets.",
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
  introduction: {
    where_and_when: 'The Ferry Rest is an inn on the Aldern, a cold river in a valley with one bad road. It is nine at night, late in October, and it has rained for five days.',
    going_on: 'A ferry used to cross here. The company that ran it closed in the spring, and it still owes money up and down the valley, for hay, for candles and for wages. Now people wait until the water drops and go over in whatever boat will take them. Nobody is crossing tonight.',
    why_here: 'You kept the company\'s books for six years, and you were the one who wrote the letters. You are on your way down the valley to your sister.',
    in_front: 'This is the kitchen, the only warm room in the house. There is soup on the stove and a bench in front of it. At the far end is a door with a new lock. Another door goes out to the yard, and a narrow stair goes up to the attic.',
  },
  opening: [
    { id: 'open.1', actor: 'world', type: 'sense', text: 'Rain runs down the kitchen window. Past the yard wall the river is over its banks and moving fast, and the ferry post has gone under.' },
    { id: 'open.2', actor: 'oskar', type: 'act', text: 'Oskar Lind has one boot off and is holding a wet sock to the oven door. He takes up most of the bench.' },
    { id: 'open.3', actor: 'mara', type: 'speech', text: "Back room's shut. Roof leaks. You can have the bench once he's off it." },
    { id: 'open.4', actor: 'oskar', type: 'speech', text: "I'm not off it yet." },
    { id: 'open.5', actor: 'mara', type: 'speech', text: 'Supper is two crowns. Are you stopping the night, or only until the rain does?' },
  ],
};

/** The rest of the valley, which comes in while the first page is being read. */
const TOWN = {
  places: [
    { id: 'stable', name: 'The stable', near: ['yard'], pc_knows: true, look: 'A stable for four horses with one in it, and a cart with a wheel that leans.', objects: ['cart', 'forty sacks of turnips', 'hay ladder'] },
  ],
  npcs: [
    {
      id: 'signe', name: 'Signe Holm', called: 'the woman in two shawls', pc_knows_name: false, at: 'attic', ties: 'Mara\'s lodger since Monday. Oskar has offered her a seat on his cart.', look: 'A straight-backed woman of about seventy, in two shawls and a man\'s boots.', honest: true, nature: "Formal and stubborn. Funny without meaning to be.", keeps: "She has never been on the water in her life.",
      wants: 'To be over the river by Thursday, when her house is sold.', should: 'She ought to have gone last week, when it was dry.',
      pressure: 'Gets politer, then stops answering.', knows: ['The sale is on Thursday at ten (she has the notice)', 'Something was moved about downstairs on Monday night (she heard it)'],
      wrong_about_pc: 'Will take any guest for another buyer on the way to the sale.',
      truth: 'The house was her husband\'s, and his brother is selling it.', lie: null,
      voice: 'Full sentences. Finishes them even when nobody is listening.', quirks: ['warms her hands on the candle', 'folds her notice smaller each time', 'corrects the day of the week'],
      trace_low: 'Signe Holm warms one hand on the candle and then changes over.',
      trace_middle: 'Signe Holm has packed the trunk, and has not taken her boots off.',
      trace_high: 'Signe Holm has a key on a ribbon round her neck, and it is not for the trunk.',
      plan: 'Ask at the landing at first light.', next: { at: 'Day 2, 06:00', action: 'Go down to the landing and look at the water.' },
    },
    {
      id: 'harl', name: 'Harl Brand', called: 'the man in the good hat', pc_knows_name: false, at: 'away', ties: 'Buys from Mara. Per is his sister\'s boy.', look: 'A tidy man of forty in a good hat, with mud to the knee on one side only.', honest: false, nature: "Good company until somebody asks a second question.", keeps: "The good hat belongs to his brother-in-law, who has been looking for it.",
      wants: 'To load up and be home before the road goes.', should: 'He should ask where things come from.',
      pressure: 'Laughs, then names a lower price.', knows: ['What Mara wants for it (she told him on Thursday)'],
      wrong_about_pc: 'Will think any stranger at the inn is another buyer.',
      truth: 'He knows quite well that it was never hers.', lie: 'He says he comes for eggs, because Mara asked him to.',
      voice: 'Cheerful and quick. Talks to the horse when he does not like the question.', quirks: ['pats whatever he is leaning on', 'counts on his buttons', 'wipes his hat with his sleeve'],
      trace_low: 'Harl Brand wipes the brim of his hat with his sleeve, all the way round.',
      trace_middle: 'Harl Brand keeps looking at the sky, and then at the road.',
      trace_high: 'Harl Brand has spread sacking on the floor of the cart, and it is empty.',
      plan: 'Come to the yard, load and go.', next: { at: 'Day 1, 21:48', action: 'Drive into the yard.' },
    },
  ],
  facts: [],
  main_plot: {
    id: 'box', question: 'Whose box is it to sell?', touches: 'Oskar laid the slates that Mara says are leaking.',
    steps: [
      { id: 's1', at: 'Day 1, 21:12', event: "Harl's boy hangs a lantern on the gate.", who: ['harl'], stops_if: 'the box is found' },
      { id: 's2', at: 'Day 1, 21:28', event: 'Mara puts the lamp in the window.', who: ['mara'], stops_if: 'the box is found' },
      { id: 's3', at: 'Day 1, 21:48', event: 'A cart comes into the yard.', who: ['harl'], stops_if: 'the box is found' },
    ],
    ends_when: 'The box is sold, returned or found.',
  },
  side_plots: [
    {
      id: 'crossing', question: 'Does Signe get over the river before her house is sold?', touches: 'She would pay for a seat on any cart that is leaving, and Harl\'s will be.',
      steps: [
        { id: 'c1', at: 'Day 1, 21:36', event: 'Signe drags her trunk across the attic floor.', who: ['signe'], stops_if: 'she has a way across' },
        { id: 'c2', at: 'Day 2, 06:00', event: 'Signe goes down to the landing alone.', who: ['signe'], stops_if: 'she has a way across' },
      ],
      ends_when: 'She is across, or Thursday has passed.',
    },
    {
      id: 'wages', question: 'Does Oskar get paid for the slates?', touches: 'Mara can only pay him out of what Harl brings.',
      steps: [
        { id: 'w1', at: 'Day 1, 22:00', event: 'Oskar asks Mara for his money.', who: ['oskar', 'mara'], stops_if: 'he has been paid' },
        { id: 'w2', at: 'Day 2, 06:30', event: 'Oskar takes the stack of slates in the yard instead.', who: ['oskar'], stops_if: 'he has been paid' },
      ],
      ends_when: 'He is paid, or he takes something for it.',
    },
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
const P = (text) => ['per', 'speech', text];
const PA = (text) => ['per', 'act', text];
const S = (text) => ['signe', 'speech', text];
const SA = (text) => ['signe', 'act', text];
const H = (text) => ['harl', 'speech', text];
const HA = (text) => ['harl', 'act', text];

const PER = {
  id: 'per', name: 'Per Brand', called: 'the boy at the gate', pc_knows_name: false, at: 'yard', ties: 'Harl\'s nephew. Afraid of Oskar\'s horse.', look: 'A boy of about twelve in a coat made for someone bigger, with the cuffs turned back twice.', honest: true, nature: "Quick, cold and bored. Proud of having been given a job.", keeps: "He dropped the first lantern in the river.",
  wants: 'To go home and get dry.', should: 'He should stay at the gate, because he said he would.', pressure: 'Looks at the gate and says he only works here.',
  knows: ['His uncle is on his way with the cart (he was sent ahead)'], wrong_about_pc: 'Takes Ilse for the cook.', truth: 'He was told to hold the gate and nothing else.', lie: null,
  voice: 'Quick. Answers the question before last.', quirks: ['kicks the gatepost', 'sniffs instead of a full stop', 'keeps bread in his pocket'],
  trace_low: 'Per kicks the gatepost twice with each foot.', trace_middle: 'Per has bread in his pocket and has not eaten it.', trace_high: 'Per has written a number on the back of his hand and keeps it out of the rain.',
  plan: 'Hold the gate until the cart is through.', next: { at: 'Day 1, 21:48', action: 'Open the gate for the cart.' },
};
const LANDING = {
  id: 'landing', name: 'The landing', near: ['yard'], pc_knows: true, objects: ['chained ferry', 'mooring ring', 'boathook'],
  look: 'Planks and mud below the yard wall. The old ferry is chained to a ring on the bank, half full of rain. In front of it the river is over its banks and moving fast.',
};

// Going somewhere: what is there the first time, and after that.
const ARRIVE = {
  yard: [
    [W('The kitchen door shuts behind you, and the light goes with it. The yard is ankle deep by the pump. Across from the house a stable stands with its half-door open.'), PA('A boy of about twelve is holding the gate shut with his back.'), P("It doesn't latch. You have to lean on it. Are you the cook?"), B('Rain runs down inside your collar.')],
    [W('The rain has not let up. The pump drips, and the stable door knocks against its post.')],
  ],
  stable: [
    [W('It is dry in here, and it smells of horse. A brown horse is asleep on its feet. Beside it is a cart with one wheel that leans, and forty sacks under a sheet.'), W('A ladder goes up to the hay. Something small is moving about at the top of it.')],
    [W('The horse opens one eye. Nothing else has moved.')],
  ],
  attic: [
    [W('The stair comes up between two beds, under the slope of the roof. There is one candle. The rain is very loud up here, and the floor is dry.'), SA('A woman of about seventy in two shawls is sitting on a packed trunk.'), S('Mind the beam. Everybody gets it once. Are you here for the sale as well?')],
    [W('The candle has burned down by a finger. The trunk is where it was.')],
  ],
  landing: [
    [W('The path goes along the wall and ends in planks and mud. The old ferry is chained to a ring on the bank, half full of rain. A boathook leans against the post beside it.'), W('In front of it the river is over its banks and moving fast. Upstream one window of the inn is lit.'), B('The planks give a little underfoot.')],
    [W('The ferry has shifted on its chain. The water is one plank higher.')],
  ],
  kitchen: [
    [W('The kitchen is hot after the dark, and it smells of onions.'), M('Shut the door, would you.')],
    [W('The lamp has been turned up. Somebody has wiped the table.')],
  ],
};
// Everything outside the kitchen, in the order it is said or seen.
const ELSEWHERE = {
  yard: {
    say: [[P("I'm Per. I'm only minding the gate. Ask my uncle, he's got the cart."), PA('Per sniffs and moves his feet.')], [P('You look like you might be the cook. Is there soup?')], [P("He said he'd be an hour. It's been an hour."), W('The gate bangs, and he leans on it again.')]],
    do: [[W('Water stands in every hoofprint. By the wall there is a stack of slates with a sack over it.')], [PA('Per watches, and kicks the gatepost.'), B('Your boots have let in water at the seams.')], [W('Behind the wall the river makes one long noise.')]],
  },
  attic: {
    say: [[S('I must be across by Thursday. They are selling my house at ten, and I should like to be in it when they do.')], [S('It is Tuesday. Nobody downstairs will tell you so, but it is Tuesday.'), SA('Signe folds a printed notice in half, and in half again.')], [S('They were moving furniture on Monday night. I knocked on the floor, and it stopped.')]],
    do: [[W('The other bed has a grey blanket and a dip in the middle.')], [SA('Signe moves the candle so that there is light on both sides.')], [W('From here you can hear the kitchen through the boards: a pan, a chair, a pan.')]],
  },
  stable: { say: [[W('The horse breathes out. Nobody else is here.')]], do: [[W('The sacks are turnips, all the way down.')], [W('There is a dry corner behind the cart, with straw in it.'), B('It is warmer near the horse.')]] },
  landing: { say: [[W('The river is louder than that. Nobody is near enough to hear.')]], do: [[W('The chain is thick, and the ring has worn a groove in the stone.')], [W('A branch goes past, faster than a horse would.'), B('Spray settles on your face.')]] },
};
const HARL = [
  [H("Evening. I'm here for eggs, that's all. You wouldn't believe the road for a few eggs."), HA('Harl pats the side of the cart.')],
  [H('You can ask Mara about that. I only drive.'), HA('Harl pats the horse, and then the cart again.')],
];

const STEPS = {
  s1: [W("A boy's face shows at the window, then the light of a lantern being hung on the gate."), M("That's only Harl's lad.")],
  s2: [MA('Mara moves the good lamp to the yard window. The table is darker for it.')],
  s3: [W('Wheels come into the yard and stop. Somebody out there is talking to a horse.'), M("That'll be the eggs.")],
  c1: [W('Something heavy is dragged across the floor overhead, and stops.'), O("That'll be Mrs Holm and her trunk.")],
  w1: [O("It's four days, Mara. I counted them again."), M('Not now, Oskar.')],
};
// The same steps, seen from outside. What happens in the kitchen isn't seen from there at all.
const STEPS_FROM = {
  yard: { s1: [PA('Per lights a lantern under his coat and hangs it on the gate.')], s2: [W('A lamp comes to the kitchen window, and the mud in front of it turns yellow.')], s3: [W('A cart comes in at the gate, with a man in a good hat walking at the horse\'s head.'), H('Whoa. Whoa. Evening to you.')] },
  attic: { c1: [SA('Signe gets hold of the trunk by one end and drags it nearer the stair.'), S('I like to be ready.')] },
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
  signe: { low: ['Signe Holm corrects the calendar on the wall with a pencil.'], middle: ['Signe Holm has not touched the plate beside her.'], high: ['The notice on the bed has been folded so often that it is coming apart.'] },
  per: { low: ['Per sniffs, wipes his nose and sniffs again.'], middle: ['Per jumps when the stable door knocks.'], high: ['There is a chalk mark on the gatepost, and Per is standing in front of it.'] },
  harl: { low: ['Harl counts something on his coat buttons.'], middle: ['Harl has not taken the horse out of its harness.'], high: ['Harl has two purses, and keeps his hand over one of them.'] },
  mara: {
    low: ['Mara licks her thumb before she picks anything up, even the kettle.', 'Mara hums the same four notes and never gets to the fifth.'],
    middle: ['Mara has put three bowls out, looked at them and put one back.', 'Mara has a pencil behind one ear and is looking for a pencil.'],
    high: ["There is lamp oil on Mara's cuff, still wet enough to shine.", 'Mara has a small new key on the string with the old ones.'],
  },
  oskar: {
    low: ['Oskar breaks his bread into squares and eats the corners first.', 'Oskar pats his boot before he sets it down.'],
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

// The player lets the story go on by itself.
const WAIT = [
  [MA('Mara takes the lid off the pot, tastes the soup and puts in more salt.'), O("You've done that once."), M("I've done it twice. It's a big pot."), OA('Oskar gives his sock a quarter turn on the rail, like a man toasting bread.'), O('My sister salts hers at the table. Everybody for himself.'), M("Then everybody's wrong at the same time.")],
  [OA('Oskar sets his good boot on the hearth and works a finger round the inside of it.'), O('There was a fish in here at four o\'clock.'), M('There was not.'), O("A small one. I put it back."), W('Rain blows against the window in handfuls. In the stove a log settles, and the light on the wall drops and comes up again.')],
  [MA('Mara cuts the loaf against her apron, turning it as she goes.'), M("Whoever wants the end had better say so. I'm not keeping it."), O("I'd have the end."), M("You had the last one.")],
];
const HAPPENS = [
  [W('Something hits the yard door low down, twice. The latch jumps.'), M("If that's the pig out again, I'm eating it."), OA('Oskar gets up on one boot and opens the door a hand\'s width. Wind comes in and puts out the candle on the shelf.'), O("It's the gate. It's come off at the top, and it's walking about.")],
  [W('There is a crack overhead, and plaster dust comes down into the soup.'), MA('Mara looks into the pot, and then at the ceiling.'), M('Mrs Holm! What have you dropped?'), O("I'd still eat it.")],
];
const OUTSIDE = [[W('The rain eases, and for a moment every gutter can be heard by itself. Then it comes on again, harder.'), B('Water finds a way in at your left cuff.')], [W('A shutter bangs somewhere up on the house. Someone pulls it to.')]];
const PASS = [[W('Hours go by. The rain stops, starts and stops. Bowls are washed and dried and used again, and the river goes on making its one noise behind the wall.'), W('A line of grey foam on the yard wall shows how high the water came.'), B('Your clothes have dried stiff, and you smell of wood smoke.')], [W('The time goes, a meal and a bucket of coal at a time. Mud dries on the step and is swept off it.')]];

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
    target: 'oskar', why: ['Oskar is more than twice your weight', 'The wet coat is as thick as a blanket', 'The floor by the bench is slippery'],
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
    target: 'mara', why: ['Mara has a table to keep between you', 'There is a hot pot in the way', 'Oskar is within reach of you'],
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
    target: 'oskar', why: ['Oskar is more than twice your weight', 'Oskar is sitting down', 'Wet wool is hard to hold'],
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

function rollFor(t, here = 'kitchen') {
  if (here !== 'kitchen') return !['attic', 'stable'].includes(here) && /\b(swim|cross|wade|jump|dive)\b.*\b(river|water|in|over)\b/i.test(t) ? 'river' : null;
  if (/\b(landing|jetty|bank)\b/i.test(t)) return null;
  if (/\b(swim|cross|wade|jump|dive|go|walk|run)\b.*\b(river|water)\b/i.test(t)) return 'river';
  if (/\b(punch|hit|slap|kick|strike|stab|attack|headbutt|swing at)\b/i.test(t) && !/\b(punch|hit|slap|kick|strike|stab|attack)\b[^.,]*\bdoor\b/i.test(t)) return /\b(mara|her|woman)\b/i.test(t) && !/\b(oskar|him)\b/i.test(t) ? 'punchMara' : 'punchOskar';
  if (/\b(force|break|kick|shoulder|smash|ram|barge|charge|throw myself|push|pry|prise|pick)\b.*\b(door|lock)\b/i.test(t)) return 'force';
  if (/\b(sneak|slip|creep|try|open|turn|keyhole|peek|peer)\b.*\b(door|handle|back[- ]room|keyhole)\b/i.test(t)) return 'peek';
  if (/\b(take|steal|grab|snatch|pocket|slip)\b.*\b(bills?|papers?|spike)\b/i.test(t)) return 'bill';
  if (/\b(shove|push|grab|pull|drag|wrestle|tackle|trip)\b.*\b(oskar|him|mara|her|man)\b/i.test(t)) return /\b(mara|her)\b/i.test(t) ? 'punchMara' : 'push';
  return null;
}
const GO = /\b(?:go|goes|walk|walks|step|steps|head|run|climb|return|get|slip|come|leave|cross|make my way)\b/i;
const WHERE = [
  ['landing', /\b(?:landing|jetty|river ?bank|ferry)\b/i], ['stable', /\bstable\b/i], ['attic', /\b(?:attic|upstairs|up the (?:narrow )?stairs?)\b/i],
  ['kitchen', /(?<!leave the )\b(?:kitchen|inside|indoors|downstairs|back in|inn|house)\b/i], ['yard', /\b(?:yard|outside|(?:go|walk|step|head|run)s? out|privy|leave the (?:kitchen|house|inn))\b/i],
];
/** The place the player goes to, or null. Only in what the PC does, never in what they say. */
function goesTo(d, t) {
  if ('player_says' in d.input || /["“]/.test(t) || !GO.test(t)) return null;
  const to = WHERE.find(([id, match]) => id !== d.place && match.test(t))?.[0];
  return to || null;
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

/** The part of the text with a fist, a door or a river in it, up to the next comma. */
const riskIn = (t) => t.split(/[,;.]\s+|\s+(?:and then|then)\s+/).find((x) => rollFor(x) || rollFor(x, 'yard')) || t;
function referee(d) {
  const here = (id) => d.present.some((n) => n.id === id);
  const inKitchen = d.place.name.includes('kitchen');
  const say = 'player_says' in d.input;
  const t = said(d.input);
  const out = { verdict: 'no_roll', kind: 'act', attempt: t, target: null, danger: null, repeat: false, changed: null, cost: null, why: [], risky_words: null, bands: [] };
  const spoken = /["“]/.test(t);
  if (!spoken && SUMMARY[say ? 'say' : 'do'].test(t)) return { ...out, verdict: 'needs_words' };
  if (!say && RESULT_ONLY.test(t)) return { ...out, verdict: 'needs_attempt' };
  if (!say && NOT_CARRIED.test(t)) return { ...out, verdict: 'not_there' };
  const before = (kind, attempt) => d.earlier_attempts.some((a) => a.kind === kind && (!attempt || a.attempt === attempt));
  if (say) {
    if (here('mara') && ASKS_ROOM.test(t) && !/\b(?:oskar|roof|leak\w*)\b/i.test(t)) return { ...out, verdict: 'roll', kind: 'persuade', attempt: 'ask for a bed', target: 'mara', repeat: before('persuade') };
    return out;
  }
  const id = rollFor(t, inKitchen ? 'kitchen' : d.place.name.replace(/^The /, ''));
  if (id && (!ROLLS[id].target || here(ROLLS[id].target))) {
    const r = ROLLS[id];
    const good = (list) => list.reduce((n, b) => n + (b.tier === 'fail' ? 0 : b.to - b.from + 1), 0);
    const earlier = d.earlier_attempts.filter((a) => a.kind === 'act' && a.attempt === id);
    const repeat = earlier.length > 0;
    const bands = repeat ? harder(r.bands, good(r.bands) - (earlier.at(-1).good_numbers - 2)) : r.bands;
    if (good(bands) < 1 || bands.length < 3) return { ...out, attempt: id }; // nothing good is left to roll
    return { ...out, verdict: 'roll', attempt: id, risky_words: riskIn(t), target: r.target, danger: r.danger || null, why: r.why, bands, repeat, cost: repeat ? 'More noise, and they are both watching now' : null };
  }
  if (STUDY.test(t) && !/\b(window|river|door|floor|ceiling|room|bills?)\b/i.test(t)) {
    const target = inKitchen ? personIn(t) : d.present[0]?.id;
    if (!here(target)) return out;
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

/** Where the clock stands after this turn: four minutes on, or where the player asked for. */
function until(time, still) {
  if (!/lets time pass/.test(still)) return later(time, 4);
  const [day, hour] = time.match(/\d+/g).map(Number);
  if (/evening/.test(still)) return `Day ${hour < 19 ? day : day + 1}, ${hour < 19 ? '19:30' : '18:30'}`;
  return /morning/.test(still) ? `Day ${hour < 5 ? day : day + 1}, 07:00` : `Day ${day + 3}, 09:00`;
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
  const still = d.input.pc_does_nothing || '';
  const inKitchen = d.place === 'kitchen';
  const isHere = (who) => d.characters.some((c) => c.id === who && c.at === d.place);
  const id = !say && d.rolled ? rollFor(t, d.place) : null;
  const to = d.rolled || d.lean || d.READING ? null : goesTo(d, t);
  const people = [];
  const places = [];
  if (to) {
    const n = count(`go-${to}`);
    marks.push(`go-${to}#${n}`);
    events = ARRIVE[to][Math.min(n, 1)];
    if (to === 'yard' && ![...d.characters, ...(d.characters_elsewhere || [])].some((c) => c.id === 'per')) people.push(PER);
    if (to === 'landing' && ![...d.places, ...(d.places_elsewhere || [])].some((p) => p.id === 'landing')) places.push(LANDING);
  } else if (id) {
    const r = ROLLS[id];
    const i = r.bands.findIndex((b) => b.label === d.rolled.result);
    const seen = count(`roll-${id}-${i}`);
    marks.push(`roll-${id}-${i}#${seen}`);
    events = seen ? AGAIN[d.rolled.tier] : r.then[i];
    if (d.rolled.harm === 'hurt') condition = `Hurt: ${d.rolled.result.toLowerCase()}.`;
    if (id === 'river' && i === 2) items.splice(items.indexOf('bag') >>> 0, 1);
    if (id === 'bill' && i === 2) items.push('ferry bill for forty crowns');
  } else if (inKitchen && !say && !d.lean && !d.READING && rollFor(t)) {
    events = AGAIN.fail; // tried too often: no roll can help now
  } else if (d.READING) {
    const { character, tier } = d.READING;
    const detail = d.READING.detail || pick(`more-${character}-${tier}`, MORE[character][tier]);
    events = [[character, 'act', detail], ...(inKitchen ? pick('beside', BESIDE) : [W('Rain drums on the slates.')])];
  } else if (d.lean) {
    events = pick(`bed-${d.lean.lean}`, BED[d.lean.lean]);
  } else if (still) {
    events = pick(/lets time pass/.test(still) ? 'pass' : /Something happens/.test(still) ? 'event' : 'wait', /lets time pass/.test(still) ? PASS : !inKitchen ? OUTSIDE : /Something happens/.test(still) ? HAPPENS : WAIT);
  } else if (!inKitchen) {
    const talk = say || /["“]/.test(t);
    events = talk && isHere('harl') ? pick('say-harl', HARL) : pick(`${talk ? 'say' : 'do'}-${d.place}`, ELSEWHERE[d.place]?.[talk ? 'say' : 'do'] || QUIET_DEEDS.slice(0, 1));
  } else {
    const talk = say || /["“]/.test(t);
    if (talk && /\b(tove|aker|bailiff)\b/i.test(t) && isHere('tove')) events = pick('say-tove', TOVE);
    const whom = /\b(oskar|lind)\b/i.test(t) ? 'oskar' : 'mara';
    const options = talk ? TALK.filter((x) => !x[2] || x[2] === whom).map(([key, match, , list]) => [key, match, list]) : DEEDS;
    for (const [key, match, list] of options) {
      if (events) break;
      if (match.test(t)) events = pick(`${talk ? 'say' : 'do'}-${key}`, list, true);
    }
    events ||= talk ? pick('quiet-say', QUIET_TALK) : pick('quiet-do', QUIET_DEEDS);
  }
  const time = until(d.time, still);
  const due = d.rolled?.harm === 'death' ? [] : d.steps_due.map((s) => s.id).slice(0, 1);
  const place = to || d.place;
  const extra = due.flatMap((s) => (to ? null : inKitchen ? STEPS[s] : STEPS_FROM[place]?.[s]) || []);
  const all = [...events.slice(0, 8 - extra.length), ...extra];
  const n = d.marks.length + 1;
  // Mara and Oskar belong in the kitchen. They come out only when a result brings them, and go back in after it.
  const at = (who) => (place !== 'kitchen' && !to && all.some(([actor]) => actor === who) ? place : 'kitchen');
  return {
    place, places_set: places, people_new: people, facts_new: [], facts_shown: [], plots_set: [], plots_closed: [],
    npcs: [
      ...(due.includes('s3') ? [{ id: 'harl', at: 'yard', look: null, wants: null, hidden: 'He wants it loaded before anyone counts the crates.', cause: 'calculation', plan: 'Wait for Mara to come out.', next: { at: 'Day 1, 22:20', action: 'Knock at the kitchen window.' }, thinks_of_pc: 'Another buyer.', remember: [] }] : []),
      { id: 'mara', hidden: 'She wants the yard kept clear until the cart has been and gone.', cause: 'calculation', at: at('mara'), look: null, wants: null, plan: 'Keep them by the stove.', next: { at: 'Day 1, 21:48', action: 'Meet Harl.' }, thinks_of_pc: 'Company, by the look of the bag.', remember: say && /\b(lie|lying|liar|sorry|promise)\b/i.test(t) ? [`The guest said: ${t}`] : [] },
      { id: 'oskar', hidden: 'He means to bring up his wages once the soup is served.', cause: 'none', at: at('oskar'), look: null, wants: null, plan: 'Wait.', next: { at: 'Day 1, 22:00', action: 'Ask Mara for a word.' }, thinks_of_pc: 'A teacher.', remember: [] },
    ],
    events: all.map(([actor, type, text], i) => ({ id: `t${n}.${i + 1}`, actor, type, text })),
    time, steps_done: due, steps_dropped: [], plan_done: [], plan_dropped: [], turning_point: null, new_marks: marks, used_marks: [],
    pc: { condition, items, dead: d.rolled?.harm === 'death' },
    scene: { kitchen: 'The kitchen, with everyone still in it.', yard: 'The yard, in the rain.', attic: 'The attic, by one candle.' }[place] || 'Out in the wet.', something_changed: true,
  };
}

// ---- Cheat mode ----

const TOVE_AKER = {
  id: 'tove', name: 'Tove Aker', called: 'the woman in the oilskin', pc_knows_name: true, at: 'kitchen', look: 'A narrow woman of about sixty in a black oilskin, with a satchel buckled under it.', honest: true, nature: "Exact and tired. Pleased by small comforts.", keeps: "This is her last job for the office, and she hasn't told them.",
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
  const inKitchen = d.place === 'kitchen';
  const done = (events, over = {}) => ({
    verdict: 'done', keep_hidden: false, time: later(d.time, 2), place: d.place, places_set: [], pc: { look, condition, items },
    facts_set: [], facts_removed: [], people_set: [], people_gone: [], npcs: [], plots_set: [], plots_closed: [], steps_done: [],
    events: events.map(([actor, type, text], i) => ({ id: `c${n}.${i + 1}`, actor, type, text })),
    new_marks: [`cheat#${n}`], used_marks: [], scene: d.scene, ...over,
  });
  if (ASKS_PC.test(t)) return done([], { verdict: 'only_the_pc' });

  if (/\b(?:morning|dawn|daybreak|tomorrow|next day)\b/i.test(t)) {
    const [day, hour] = d.time.match(/\d+/g).map(Number);
    return done(!inKitchen ? [W('It gets light slowly. The rain has stopped, and the river is still loud.'), B('Your neck is stiff down one side, and your cuffs have dried hard.')] : [
      W('Grey light comes in at the kitchen window. The rain has stopped, and the river is still loud past the yard wall.'),
      MA('Mara rakes out the stove and lays new sticks.'), O("My sock's dry."), B('Your neck is stiff down one side, and your cuffs have dried hard.'),
    ], {
      time: `Day ${hour < 6 ? day : day + 1}, 06:40`, steps_done: d.plots.flatMap((p) => p.steps.map((s) => s.id)), pc: { look: look.replace('soaked', 'creased'), condition: 'Dry, and stiff from the night.', items },
      facts_set: [{ id: 'f3', truth: 'Harl came with a cart in the night and has not paid for the strongbox yet.', known_by: ['mara'], signs: ['cart tracks in the yard mud', 'the good lamp is back on its hook'], in_the_open: false }],
      scene: 'Early, with the light coming.',
    });
  }

  const who = /\boskar\b/i.test(t) ? 'oskar' : /\bmara\b/i.test(t) ? 'mara' : null;
  const tie = new RegExp(`\\b(?:my|ilse['’]?s)\\s+(?:\\p{L}+\\s+)?(${FAMILY})\\b`, 'iu').exec(t)?.[1].toLowerCase();
  if (who && tie) {
    const secret = /\bsecret(?:ly)?\b|\bnobody knows\b|\bwithout (?:me|anyone) knowing\b|\bhidden\b/i.test(t);
    const { hidden, cause, thinks_of_pc: _, remember, tracesGiven, ...person } = d.characters.find((c) => c.id === who);
    const name = person.name.split(' ')[0];
    const truth = `${person.name} is the ${tie} of ${d.character.name}.`;
    const quiet = { mara: [W('The kettle lid lifts and drops back.'), MA('Mara moves the kettle off the heat with a cloth.')], oskar: [OA('Oskar turns the sock over and hangs it back up.')] };
    const known = { mara: [M("You might have written first. I'd have kept the good bread back."), MA('Mara gets the blue bowl down from the top shelf.')], oskar: [OA('Oskar shoves his coat along the bench to make a space.'), O("You've not changed. You were always wet.")] };
    return done(person.at === d.place ? (secret ? quiet : known)[who] : [W('The rain comes down a little harder.')], {
      keep_hidden: secret,
      facts_set: [{ id: 'tie', truth, known_by: [who], signs: ['a pencilled name inside a cupboard door', `${name} knows how the coat fastens`], in_the_open: !secret }],
      people_set: [{ ...person, knows: [...person.knows, truth], ties: `${truth} ${secret ? 'Has told nobody.' : 'They both know it.'}`, wrong_about_pc: secret ? person.wrong_about_pc : 'Thinks she has come to stay.' }],
      npcs: [{ id: who, hidden: secret ? 'Knows that this is family and has not said so.' : 'Is glad to see family, and worried about the beds.', cause: secret ? 'fear' : 'none', at: person.at, look: null, wants: null, plan: person.plan, next: person.next, thinks_of_pc: 'Family.', remember: [] }],
    });
  }

  if (/\b(?:bailiff|officer|constable|stranger|visitor|guest|someone|somebody)\b/i.test(t) && /\b(?:arriv\w*|com(?:e|es|ing)|turn\w*|show\w*|knock\w*|walk\w*|enter\w*|visit\w*|appear\w*|bring|here)\b/i.test(t)) {
    if (d.characters.some((c) => c.id === 'tove')) return done([TA('Tove Aker comes back in from the yard and wipes her boots twice.'), T("It's no better out there.")]);
    if (!inKitchen) return done([TA('Tove Aker comes in out of the dark in a black oilskin, with the water running off her.'), T("Bailiff's office. I'm looking for a Mrs Fenn, and I should like to find her sitting down.")], { people_set: [{ ...TOVE_AKER, at: d.place }], scene: 'Tove Aker has arrived.' });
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

/** The introduction is prose already: one block for each part, then the scene. */
const opening = (d) => ({ blocks: [...d.introduction.map((e) => ({ kind: 'narrator', ref: null, text: e.text })), ...writer(d).blocks] });

/** Notes put together from the turns themselves: where, with whom, and the lines worth keeping. */
function keeper(d) {
  const lines = d.turns.flatMap((t) => [...(t.player_says ? [['You', t.player_says]] : []), ...t.shown.filter((b) => !['narrator', 'body'].includes(b.voice)).map((b) => [b.voice, b.text])])
    .filter(([, text]) => text.length < 180 && !/["“”]/.test(text));
  const people = [...new Set(lines.map(([who]) => who).filter((who) => who !== 'You'))];
  const places = [...new Set(d.turns.map((t) => t.place).filter(Boolean))];
  const and = (list) => list.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return {
    summary: `${places.length ? `You were at ${and(places)}.` : 'The evening went on.'} ${people.length ? `${and(people)} spoke with you.` : 'Nobody had much to say.'}`,
    matters: [...d.turns.filter((t) => t.result).map((t) => `The dice said: ${t.result}.`), ...lines.slice(-6).map(([who, text]) => `${who} said: “${text}”`)].slice(0, 10),
    people: d.people.map(({ name }) => ({ name, known: lines.filter(([who]) => who === name).slice(0, 1).map(([, text]) => `Said: “${text}”`) })),
    places: [],
  };
}
const fold = (d) => ({ summary: [...new Set(d.chapters.flatMap((c) => c.summary.match(/[^.]+\./g) || []).map((x) => x.trim()))].slice(0, 4).join(' '), matters: d.chapters.flatMap((c) => c.matters.slice(0, 2)).slice(0, 12) });

const starts = () => ({ starts: [
  { title: 'In out of the rain', text: 'In the kitchen of the Ferry Rest, after dark. Two people are arguing about supper.' },
  { title: 'The last stretch of road', text: 'On the valley road an hour before dark, with the river coming over the verge and one lit window ahead.' },
  { title: 'At the ferry landing', text: 'At the old landing in the rain. The ferry is chained up, and a man is reading the notice nailed to the post.' },
] });

/** The demo's plan is fixed, like its story. */
const director = (d) => ({
  premise: 'A box that was held against a debt is about to be sold to somebody who will not ask. The guest by the stove wrote the letters that began it.',
  heading: 'Whoever ends the night with the box will have to answer for it to the whole valley.', last_chapter: d.plan?.chapter_has_turned ? 'The night of the cart is over.' : '',
  chapter: { title: d.plan?.chapter_has_turned ? 'After the rain' : 'High water', question: 'Whose box is it to sell?' },
  events: [
    ['cart', 'Harl drives into the yard in the worst of the rain, and his horse goes down on the cobbles.', "Harl's hurry", 'Day 1, 21:48'], ['four', 'Oskar puts four days of wages to Mara in front of everybody.', 'the slates', 'when the cart is in'],
    ['trunk', 'Signe has her trunk carried to the landing in the middle of the night.', 'the sale on Thursday', 'Day 2, 05:00'], ['wall', 'The river takes the yard wall and half the woodpile.', 'five days of rain', 'Day 2, 03:00'],
    ['lid', 'The box comes open in front of people the company owed.', "Mara's debt", 'when it is moved'],
  ].map(([id, what, grown_from, when], i, all) => ({ id: `${id}${(d.plan?.chapter.n || 0) + (d.plan?.chapter_has_turned ? 1 : 0) || 1}`, what, grown_from, when, where: '', needs: '', final: i === all.length - 1 })),
  scene: { lands: 'Supper, and who sleeps where.', presses: [{ who: 'Mara', wants: 'everyone kept by the stove', by_when: 'Day 1, 21:48' }], complicates: 'The only dry bed is behind the new lock.', closes: 'Wheels in the yard.' },
  steps_changed: [], elsewhere: ['Per holds the gate in the rain.', 'Signe Holm sits on her packed trunk in the attic.'],
  fresh: ['Berit Aas, who keeps the mill and lends out her boat. Wants her hay money. Talks as if everyone were slightly deaf.', 'A drowned cow comes down the river and lodges against the ferry.'],
});
/** One line about a page for the journal, put together from its last words. */
function lineFor(p) {
  if (p.n === 1) return 'You were in the kitchen of the Ferry Rest, out of the rain. Mara Fenn said the back room leaks, and asked two crowns for supper.';
  const said = p.shown.filter((b) => !['narrator', 'body'].includes(b.voice)).at(-1);
  if (p.result) return `${p.result}.`;
  return said ? `${said.voice} said: “${said.text}”` : p.shown.at(-1)?.text.match(/^[^.!?]+[.!?]/)?.[0] || 'A little time passed.';
}
const snapshot = (d) => ({ standing: d.people_here.map((who) => ({ who, doing: 'Where the last page left them.' })), in_progress: 'Supper is being made.', weather: 'Rain and wind, after dark.', at_hand: d.place.objects.slice(0, 4), lore: [], place_now: '', things: [], people: [], left: [], pc_no_longer_has: [], pc_promises: [], pc_promises_settled: [], lines: d.pages.filter((p) => d.lines_for.includes(p.n)).map((p) => ({ n: p.n, line: lineFor(p) })) });

/** The scripted lines were checked by hand, so the demo's Checker has nothing to report. */
const checker = () => ({ bad: [] });

const ANSWERS = { starts, world: () => WORLD, town: () => TOWN, referee, gm, cheat, opening, writer, checker, keeper, fold, director, snapshot };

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
