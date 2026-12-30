// Ready-made worlds and characters. The player picks each separately, or writes their own, and can change all of it.
// The people are our own; the worlds are named and described in our own words. `past` holds facts only, never what the PC feels or wants.

export const WORLDS = [
  {
    id: 'skyrim',
    title: 'Skyrim',
    about: 'Civil war, the first snow, and talk of a dragon. Set around the harbour town of Dawnstar.',
    text: {
      world: 'Skyrim, late autumn in the year 201 of the Fourth Era.\n\nThe province is in a civil war. The Imperial Legion holds Solitude in the west. Ulfric Stormcloak and his rebels hold Windhelm in the east. The Pale, with its harbour town Dawnstar, sides with the rebels. People are careful about what they say to strangers. The worship of Talos is banned by treaty, and many Nords keep to it anyway.\n\nDawnstar is small: a harbour with ice at its edges, an iron mine, a quicksilver mine, an inn and the jarl\'s longhouse. A night outdoors without fire can kill. On the roads there are wolves and bandits. The old tombs hold draugr, the walking dead, and sensible people stay out of them.\n\nThere is talk that a dragon burned the town of Helgen. Most people here don\'t believe it.\n\nMagic is real, but few Nords use it and many distrust it. Healing potions work and cost more than a miner earns in a week. Money is the septim, a gold coin.',
      style: 'Plain and cold, like a working day in winter. Short sentences. People are blunt, dry and slow to trust. Fights are quick and ugly, and wounds matter afterwards.',
      keepOut: 'Chosen ones and prophecies about my character. Famous people from the game walking into the story. Game terms like levels, quests or health bars.',
    },
  },
  {
    id: 'lotr',
    title: 'The Lord of the Rings',
    about: 'Bree and the empty road east of it, as riders in black start asking questions.',
    text: {
      world: 'Middle-earth, late September in the year 3018 of the Third Age.\n\nThe Bree-land is four villages, Bree, Staddle, Combe and Archet, where Men and hobbits live side by side. The Shire is to the west. The Great East Road runs through Bree and on into empty country. The Forsaken Inn is the last house on it for many days.\n\nThe times are uneasy. People with bundles and carts are coming up the Greenway from the south, and not all of them are honest. Riders in black have been asking questions along the roads. Dogs hide from them, and nobody knows who they are. The Rangers, tall weathered wanderers, come and go. Bree folk don\'t trust them and don\'t know what they do.\n\nDwarves travel the road to trade. Elves pass now and then and are rarely seen. Beyond the road there are wolves, bogs and old ruins, and some of the ruins are better left alone.\n\nMagic is old, quiet and rare. Nobody throws fire about. Great things are happening in the world, but nobody here knows of them. Money is silver pennies.',
      style: 'Unhurried and close to the ground: weather, food, tired feet, lamplight. Country people talk like country people. Dread stays at the edge of things and is seldom explained. No grand speeches.',
      keepOut: 'Famous people from the books walking into the story. My character being chosen for a great quest. Gore.',
    },
  },
  {
    id: 'potter',
    title: 'Harry Potter',
    about: 'Hogwarts in 2003, five years after the war.',
    text: {
      world: 'The hidden wizarding world of Britain, November 2003. The war against Voldemort ended five and a half years ago.\n\nHogwarts is a school of magic in a castle in the Scottish Highlands. The castle has been repaired since the battle there, but some corridors are still closed. It has moving staircases, portraits that talk and gossip, ghosts, and house-elves who work in the kitchens. The students are 11 to 18 and live in four houses: Gryffindor, Hufflepuff, Ravenclaw and Slytherin. The Forbidden Forest is out of bounds. The village of Hogsmeade is a walk away.\n\nThe Restricted Section holds books that can hurt a reader or teach something dangerous. A student needs a teacher\'s signed note to use it.\n\nSpells need a wand, the right words and practice, and they can go wrong. Nobody can appear or vanish by magic inside the grounds. Nothing brings back the dead. Using the three Unforgivable Curses on a person means prison in Azkaban. People without magic, called Muggles, must not find out about any of it.\n\nMany families lost someone in the war, on both sides, and it is not much talked about. Money is Galleons, Sickles and Knuts.',
      style: 'Dry and warm, with odd magical things treated as normal. Funny in small ways. Quieter and stranger after dark.',
      keepOut: 'Famous people from the books taking over the story. Any romance or sexual content with students. Children being badly hurt. Prophecies about my character.',
    },
  },
];

export const CHARACTERS = [
  {
    id: 'skyrim', // the world they come from
    title: 'Ragna Cold-Oar',
    about: 'A strong Nord boat hand with a bad knee, looking for her missing brother.',
    text: {
      name: 'Ragna Cold-Oar',
      body: '31, a Nord woman, 175 cm and 78 kg. Strong back and shoulders from years at the oars. Her left knee is bad and can give way on ice or stairs. Bears cold well.',
      skills: 'Good with boats, ropes and ice. Can set a bone and stitch a cut. Fair with a hand axe against one person, but has never fought in a line or against someone in armour. Reads slowly. The only magic she has is a small flame in her palm that lasts a few breaths and leaves her tired.',
      habits: 'Tests knots that other people have tied. Sits where she can see the door. Eats fast.',
      past: 'Born in Dawnstar, the daughter of a ferryman. She worked the cargo boats on the Sea of Ghosts, then drove a supply cart for the Imperial Legion for two winters. Her contract ended this summer, and she has the paper that says so.\n\nHer younger brother Eirik joined the Stormcloaks. His last letter came four months ago from a camp somewhere in the Pale. It says he would be in Dawnstar by the first snow. The first snow fell nine days ago.\n\nShe has just arrived with the letter, a hand axe, a wool cloak and 40 septims.',
    },
  },
  {
    id: 'lotr', // the world they come from
    title: 'Corby Marlbank',
    about: 'A hobbit who carries letters, with a sealed packet to deliver.',
    text: {
      name: 'Corby Marlbank',
      body: '41, a hobbit, 108 cm and 36 kg. Quick and light on his feet, but no match for a grown Man\'s strength. Short of breath on long climbs since a fever last winter. Tough bare feet.',
      skills: 'Walks very quietly and hides well. Throws a stone straight. Knows the paths between Bree and the Weather Hills. Good at bargaining, cooking and remembering faces. Can\'t swim. Has never used a sword. Knows no magic.',
      habits: 'Pats his coat pocket to check it. Hums while he walks. Never leaves food on a plate.',
      past: 'He grew up in Staddle, a village near Bree, and carries letters and small parcels around the Bree-land for a living.\n\nTen days ago a dwarf called Hanar gave him a sealed packet the size of a hand. He was to bring it to the Forsaken Inn, a day\'s journey east of Bree, and give it back to Hanar there. Half the money was paid at once: eight silver pennies. Hanar was due at the inn three days ago.\n\nHis mother\'s roof in Staddle has to be mended before winter, and the thatcher wants fifteen pennies.\n\nHe has a walking stick, a small knife, a blanket, some bread and cheese, and the packet. The seal is whole.',
    },
  },
  {
    id: 'potter', // the world they come from
    title: 'Callum Thwaite',
    about: 'A young wizard, new in the Hogwarts library, with one book missing.',
    text: {
      name: 'Callum Thwaite',
      body: '24, a wizard, 180 cm and 68 kg. Thin and not strong, but walks fast and can stay up all night. Wears glasses and sees badly without them.',
      skills: 'Good at everyday spells: mending, lighting, unlocking simple locks, bringing small things to him. Knows books and old handwriting very well. Weak at duelling: he can shield himself for a moment or knock a wand away with luck. Bad on a broom. He needs his wand in his hand to do any magic.',
      habits: 'Straightens books and papers that aren\'t his. Pushes his glasses up with a knuckle. Drinks tea cold.',
      past: 'He was born in Leeds to parents without magic, and was in Hufflepuff at Hogwarts. In 1997 the Ministry took his wand because of his family, and he spent that year hidden in his aunt\'s attic. After the war he got a new wand, hawthorn and unicorn hair, went back and passed his exams.\n\nHe then worked for four years in the stockroom of a bookshop in Diagon Alley. Three weeks ago he started at Hogwarts as assistant to the librarian.\n\nThis morning the librarian left for a week to look after a sick relative and gave him the keys, including the one to the Restricted Section. At closing time he counted those shelves. There should be 212 books. There are 211.',
    },
  },
];
