// A ready-made world: the border ford between Rohan and Gondor, days before the War of the Ring reaches it.
// The people are our own; the setting is described in our own words. Only the gamemaster reads `behind`.

export default {
  id: 'lotr',
  title: 'The Lord of the Rings',
  about: `Orcs cross the river at night, something sings in the wood, and the beacon above the village has never been lit. War is days away.`,

  text: {
    world: `Middle-earth, 20 February in the year 3019 of the Third Age. Athford is the last village of Rohan. A shallow stream runs past it, and on the other bank Gondor begins.

The hill stands over everything here. Its slopes are black with old forest and its top is a bare green lawn. A king lay buried there for two and a half thousand years before his people carried him away, and birds still don't sing near the place. A stair of 530 steps goes up through the trees. Halfway, on clear nights, thin silver lines come out on the rock in the shape of a door. By day there is only stone.

The beacon stands near the top, timber stacked as high as a house. It is the last of seven along the mountains. Nobody in the village has ever seen it burn. If it does, Gondor is calling for help, and Rohan has sworn to ride.

The Whispering Wood is the forest round the hill. Since January something has been singing in it after dark, in a language no villager knows. Dogs lie down to listen. The woodcutters say that the paths have moved, and that oaks which stood back from the road at harvest now stand beside it. They have stopped going in.

The river lies to the north, behind miles of reeds. It is the Anduin, the Great River, and the far bank belongs to the enemy. Orcs come over at night. This month red fires have been seen on an island where no one lives, and twice a long, thin cry has passed high above the water. Three eel catchers who heard it lie in the village hall under all the blankets there are, and can't get warm.

War is close. Sauron, the Dark Lord, is gathering every creature he commands in Mordor, the land behind the eastern mountains. From the hilltop the sky over there is brown at noon. Last June his soldiers took half of Osgiliath, Gondor's old river city, and the last bridge fell. He has been defeated before, by greater armies than anyone can raise now.

Magic is real, quiet and never for sale. Elves and Dwarves work it into the things they make. Songs can wake what is asleep. An oath spoken with full weight has a power of its own, and so does a curse. Some healers can call back a person who is sinking, and are worn out for days. Nobody throws lightning.

The Black Riders are Sauron's greatest servants. There are nine, and the old books say that they were once kings of Men. Terror goes with them the way heat goes with a fire. Strong men drop their swords, and those who come too close may sicken with cold and bad dreams, and die. Last September they rode through Rohan by night, going north.

Elves are leaving Middle-earth for ever, a few each year, sailing west over the sea. Dwarves have lost most of the great halls they carved.

Rohan is a kingdom of horse people, tall, fair, proud and quick to laugh. Few of them read, and their history is in songs. Gondor is far older, a tired kingdom of stone cities and soldiers. Five hundred and nine years ago its ruler gave the riders this land, and on this hill the two peoples swore to come when the other called. Athford means the ford of the oath.

Rohan has a second war at its back. Saruman, the wizard of Isengard, was a friend for years, and now his orcs are fighting the king's son for the western rivers. King Théoden is old, ill and seldom seen. His counsellor Gríma speaks for him. Behind his back he is called Wormtongue.

Athford has four hundred people, and as many again who have fled from burned farms and sleep in the wool barns. Lady Wulfrun rules from a timber hall with a gilded horse over the door. Her son is away at the western war. Eadwig, a horse breeder, lost both his sons in a raid last autumn and feeds the barn families at his own cost. Ten wardens from Gondor keep the beacon. The inn, the Two Oaths, has a door for each kingdom.

The king's order arrived this week. All horses fit for war must be driven west to his own town by the end of the month. Wulfrun has not said yes.

Law is spoken here, not written. A guest leaves long weapons at the hall door and is owed one night's food and fire. A killing is paid for in silver to the dead person's family. Horse thieves hang. For a broken oath there is no payment at all, and people stop saying the oath-breaker's name.

Silver is weighed, not counted. An ounce feeds one person for a week, and a man's life costs a hundred and twenty. People eat barley bread, smoked eel and mutton. They swear by Béma, the great hunter of old songs.

Wild men have been seen at the edge of the wood, short, heavy people who vanish between two trees. Some of the village men hunt them with dogs. Nobody has tried talking to them.

The children have a skipping rhyme this winter. Their mothers have told them to stop.

Who'll come, who'll come, when the hill burns red?
The living, if they're willing. If they're not, the dead.`,

    style: `Tell it like someone by a fire who knows the old songs and has also slept in wet boots. Start close: weather, hands, animals, bread. Then let something very old show itself, and give it room. Wonder and dread come through what people see and hear, and are never explained at once. Riders speak plainly and joke when they are frightened. People from Gondor choose their words. Fights are short and terrible. Courage looks like tired people doing the next thing.`,

    keepOut: `Famous people from the books taking over a scene or solving the problem.
A great destiny or secret royal blood for my character.
Spells thrown like weapons.
Torture described in detail.`,
  },

  starts: [
    {
      id: 'hunt',
      title: 'The man in the ditch',
      text: `20 February, after dark, where the road runs along the edge of the Whispering Wood. You have got down into a ditch to let some riders pass, seven of them with torches and big dogs. They are shouting to each other about a wild man. Then you hear breathing that isn't yours. He is an arm's length away, no taller than a child of ten and as broad as a barrel, with an arrow through his calf. He presses something into your palm. It is a little stone figure of a squatting man, and it is as warm as new bread. The dogs have turned round.`,
    },
    {
      id: 'trees',
      title: 'The road that was here last night',
      text: `21 February, first light. You lay down last night beside the road to Athford, in open grass, with your back against a milestone. The milestone is still there. The road is gone. Oaks stand where it was, huge and wet and grey with moss, and one long root lies across your blanket as lightly as a hand. Deep among the trees somebody is singing, too softly for you to catch the words. The leaves are moving, and there is no wind. Closer, on your left, a man is calling for help in a hoarse voice. The nearest oak is leaning towards him.`,
    },
    {
      id: 'reeds',
      title: 'What the orcs are afraid of',
      text: `21 February, an hour before midnight, far out in the Long Reeds. You are lying flat in an eel boat, under a wet net. Old Beornoth, who owns the boat, pushed you down there himself. A raft full of orcs is sliding past, so near that you can smell the tallow on their mail. They are quarrelling about supper. Then a cry comes over the river, long and thin and very high up, and the orcs throw themselves on their faces. Beornoth has let go of the pole. The boat turns slowly out of the reeds, into the open water, towards the raft.`,
    },
    {
      id: 'wedding',
      title: 'A light on the hill',
      text: `22 February, evening, in Wulfrun's hall at Athford. The village smith is marrying a beacon warden, and three hundred people have decided to be happy until morning. There is roast mutton, a fiddle and a great deal of ale. By custom the oath cup is held by somebody from neither family while the couple drink. The bride looks round the hall and points at you, and everyone cheers. The silver cup is heavy and full to the brim. A small boy at the window says there is a light up by the beacon. All ten wardens are here, at the tables.`,
    },
  ],

  characters: [
    {
      id: 'estrith',
      title: 'Estrith',
      about: `She steals horses back from Mordor by night. She owes 43 ounces of silver for a man she killed.`,
      text: {
        name: `Estrith`,
        body: `36, a woman of Rohan, 178 cm and 70 kg, long-legged and tough as rope. Fair hair cropped short since she got lice last summer. A horse once broke her left collarbone and it set crooked, so that shoulder sits lower than the other. Her right ear hears nothing. She can sleep in a saddle and go two days on very little food. Her voice carries across a field, even in a whisper.`,
        skills: `Rides anything, in the dark, without a saddle, and gets strange horses to follow her. On horseback she is deadly with a light spear and good with a short bow. Moves well at night and knows the Long Reeds. On foot she is an ordinary fighter, and in armour a slow one. She can't swim: she crosses rivers holding on to a horse's mane. She can't read. She is dreadful with officials and makes most arguments worse. She has no magic.`,
        habits: `Leans her forehead on a horse's neck before she mounts. Checks every girth and hoof, including other people's. Sits with her deaf ear to the wall. Eats from the point of her knife. Whistles in the stable and nowhere else. On the night of each new moon she washes, puts on a clean shirt and takes silver to a widow's door.`,
        past: `She was born in a turf house at the edge of the Long Reeds and was breaking horses for pay at fourteen. At twenty she won a race to the river and back against the king's own riders, on a mare that she had borrowed without asking. She married one of the men she beat. Eadred died of a fever eight years ago. Their daughter, Wyn, is thirteen and serves in Lady Wulfrun's hall.

When the raids began, Estrith started crossing the Great River at night to bring stolen horses home. She did it more than twenty times. She has walked through an orc camp in a dead orc's cloak, untied fourteen horses and ridden out through the cooking fires. In Athford they sing about that one, with a chorus.

On 3 October she took five others. The horses came back, and four of the five. Eadmer, her husband's younger brother, was twenty years old. He had stayed on the east bank to hold the rope until everyone was across. No body was found.

In November a royal collector named Grimwald came for a neighbour's plough mare, over a debt of two ounces, and hit the neighbour's boy with the halter. Estrith put a spear through him. The assembly set the full price, a hundred and twenty ounces, and forbade her to ride under Wulfrun's banner until it is paid. She has paid seventy-seven. Grimwald's widow, Golde, weighs each payment twice, then gives her a cup of water, as a host must.

Wyn has spoken to her only in the Common Speech since then, the way people speak to travellers.

Estrith owns a spear, a bow, two ounces of silver and a black mare called Soot. Orcs take black horses first. Soot is number 88 on the king's list.`,
      },
    },
    {
      id: 'halvorn',
      title: 'Halvorn',
      about: `A Ranger of the North, among the best hunters alive, on the trail of the man who sold his friends to the Black Riders.`,
      text: {
        name: `Halvorn`,
        body: `47, a Man of the Dúnedain, a northern people who live long, so he looks about 35. 191 cm and 84 kg, dark-haired and grey-eyed, with a scar like a horseshoe on his left shoulder. Walks thirty miles a day without trouble and sleeps well on stones. His left hand has been cold to the touch since September. On bad nights frost forms on a cup he holds in it.`,
        skills: `Tracks people over stone and after rain. Superb with a longbow and very dangerous with a sword, and he can stay unseen in open country. Speaks Elvish. With the herb kingsfoil he can ease fever and the sickness the Black Riders leave, but it costs him a day of fever, and may fail. When a Black Rider is near, his left hand slows and aches, which also warns him. He lies badly, haggles worse, rides no better than a farmer, and offends people at table.`,
        habits: `Reads the ground at every doorway. Chooses a tree or a wall to put behind him. Buries his campfires. Whittles pegs, spoons and small animals, and leaves them where children will find them. Tests the wind with a wet finger, even indoors. Warms his left hand under his arm. Eats whatever he is given and goes back for more.`,
        past: `His people were kings in the North until the kingdom fell. What is left of them are the Rangers, who guard villages where they are taken for tramps. Halvorn joined them at twenty. He once followed a troll for nine days by the smell of a cheese that it had stolen. He got the troll, and the cheese.

On the evening of 22 September he was at Sarn Ford, on the southern road into the Shire, with four friends. The Black Riders came down to the water at dusk. The Rangers held the ford until long after midnight. Halvorn put three arrows into one Rider, and it kept coming. Its horse went over him in the shallows. He woke in daylight with Rhudan on one side of him and Beldir on the other, both dead. Carnil lay on the bank. Tarbor, the fourth, had drawn two of the Riders away along the road, and came back two days later on somebody else's pony.

The Riders had come in the few minutes when the watch was changing. Somebody had sold them the hour. In November a stable hand in Bree gave Halvorn a name: Harl, a carter with a split thumbnail who feeds his mules apples. He had been drinking on southern silver since August.

Halvorn promised Tarbor that he would bring Harl home. Tarbor asked for the word "alive" as well, and did not get it.

He has followed those mules for three months, down the empty road to the south and through the lines of two armies. Neither army saw him. On 2 February, in the king's town, he learned that Harl had taken a load of salt east, to Athford.

Ivren, who keeps bees near Bree, has known for six years what he does. She lent him her good knife and has told him to bring it back himself.

He has the knife, a sword, a longbow, twenty arrows and a pouch of dried kingsfoil.`,
      },
    },
    {
      id: 'ginna',
      title: 'Ginna',
      about: `The best lock-breaker of all the Dwarves, and she'll tell you so. She has bet her beard on one door.`,
      text: {
        name: `Ginna`,
        body: `96, a Dwarf woman in the middle of life, 137 cm and 72 kg, most of it shoulder. A copper beard in two oiled plaits with gold rings on them, and strong, clean, beautiful hands. Strangers take her for a man, as they do nearly all Dwarf women. Lifts her own weight, bears heat and cold well, and sees in light that leaves others blind. Bad knees on long stairs.`,
        skills: `Opens locks, traps, strongrooms and hidden doors. Reads stone like a letter, copies any handwriting and cheats beautifully at dice. Strong with a mattock in a narrow place, and slow in the open. Given three nights, silver and moonlight, she can set a word on a small door or box so that only the word opens it. Her hands shake for a day after it. She can't ride, swim or move quietly. She can't walk away from a bet, or from praise.`,
        habits: `Knocks on walls and puts her ear to them. Plays with other people's padlocks and hands them back open. Keeps her own dice in her left boot and somebody else's in her right. Oils her beard before anything dangerous. Buys drinks for the whole room when she is winning and for herself when she isn't. Scratches a tiny G inside every lock she beats.`,
        past: `She was born in a rented room in the Iron Hills and was eighteen when her people won back Erebor, the Lonely Mountain, from the dragon. At thirty she opened the treasury there in the time it takes to eat an apple. King Dáin had offered a prize to anyone who could. He fined her for bringing the apple core, and then hired her.

Since then she has opened the strongroom of the Master of Lake-town, at noon, on market day, and left him the address of a better locksmith. She has opened a troll's larder from the inside. Three inns in Dale have her portrait behind the bar, so that new staff know not to play dice with her. Her brother, Rekk, a careful mason, has twice paid to get her out of prison. He brings a cake each time.

Sigrun, the locksmith in Dale, made the one lock that has ever beaten her. They have sent each other insulting parcels for eleven years.

An old account stone from Moria lists the doors that Dwarves made there for Men. Beside one, on a hill called the Halifirien, is a note: opened by no craft. Ginna copied the stone. She learned two dead languages from a raven keeper. She built the door again in Rekk's cellar, from the measurements, and spent fourteen months on it. Then she bet Sigrun two hundred silver pieces and her own beard that she would open the real one by midsummer.

Her father, Hepti, went with Balin to win back Moria thirty years ago. In his last letter he asked for his nine small chisels. She had lost them at dice. She has won back seven, and they are the ones she works with.

She has the chisels, a mattock, a rubbing of the account stone, both pairs of dice and nine silver pieces. She told Rekk that she was visiting a cousin.`,
      },
    },
  ],

  behind: {
    note: `The enemy means to keep Rohan at home. Zimran, a captain from Umbar in Sauron's service, has four hundred orcs and sixty Men hidden on an island in the Long Reeds. On the night of 7 March, under a full moon, a Black Rider will join them. They are to take the hill, keep its beacon dark and hold the ford.

The beacon can't burn as it stands. Its oil has been sold and its timber is soaked. The only dry wood is behind the silver door or in a forest that is waking up and hates axes.

The singer is Mithiel, an Elf scout of Lothlórien. She is waking the trees to fight the orcs. Awake, they don't tell orcs from villagers.

Wider events run on. The king's son dies in the west on 25 February. Gríma falls on 2 March. The other six beacons are lit before dawn on 8 March. Sauron's darkness covers the sky on the 10th. About the 12th the king comes to this ford with six thousand riders, bound for Minas Tirith. If the hill stayed dark they come too late, and if the ford is held they can't cross.`,

    people: [
      {
        name: `Wulfrun`,
        look: `58, the Lady of Athford, broad and upright, with iron-grey plaits, her dead husband's belt and flour on her sleeves. She bakes when she has something to decide.`,
        nature: `Lets people shout until they are tired, then gives one order. Fears being pitied. Defers to the king, and to nobody else. Fair, and slow to forgive waste.`,
        wants: `To keep these eight hundred people alive, and to see her son Leofa, 26, ride home from the west.`,
        hidden: `If the beacon burns, she does not mean to answer. Her husband and both her brothers died riding to other people's wars. She has had a mountain cave stocked with food for the village, and has told only Eadwig.`,
        ties: `Grew up with Eadwig and trusts him above anybody. Plays a board game every week with Halmir, the beacon captain, and has not found a way to tell him.`,
        voice: `Low, dry, unhurried. "You've told me what you're angry about. Now tell me what you want." "Sit down. Nobody was ever sensible standing up."`,
        where: `Her hall, or the bakehouse behind it before dawn.`,
      },
      {
        name: `Eadwig`,
        look: `52, master of the Blackmere stud, big, red-bearded, well dressed, thinner in the face than he was. Always carrying something for somebody.`,
        nature: `Generous before he is asked. Never sits at his own table while there is anyone left to serve. When he is cornered he makes a gift, then a joke, then goes very quiet. Defers to Wulfrun, whom he has loved for thirty years.`,
        wants: `His sons back: Ceolm, 22, and Hereric, 20.`,
        hidden: `Orcs hold them on the island. On the first night of each month he brings Zimran black horses and answers his questions, and gets a line in Hereric's writing in return. The last two lines used the same words, and he tells himself that it means nothing. In truth Hereric died in January, and his brother writes them now.`,
        ties: `Paid for the burial of Beornoth's wife. His dogs killed the nephew of Shân, a wild man, two winters ago. Has told Zimran about Wulfrun's cave.`,
        voice: `Warm and rambling, until dates come up. "Sit, sit, you look like a fence post. Who's feeding you?" "The first of the month? No. Any other day, friend."`,
        where: `Blackmere; the wool barns, with a soup cart, every second day.`,
      },
      {
        name: `Halmir`,
        look: `61, captain of the beacon wardens, stooped and clean-shaven, in a patched black surcoat brushed every morning. Climbs the stair each dawn and pretends not to be breathless.`,
        nature: `Avoids quarrels by quoting regulations, then does the kind thing in secret. Fears being the captain who failed. Has obeyed Minas Tirith by reflex all his life, and has begun to stop.`,
        wants: `To see the beacon lit if it must be, keep his young men alive, and grow beans.`,
        hidden: `In January his three youngest wardens, Carandil among them, were called to the island fort of Cair Andros, where the fighting will be. He answered that they had fever. He also knows how the silver door opens. His fathers handed it down, with a warning not to try.`,
        ties: `Loves Carandil like a son and says so to everyone except Carandil. Has not inspected the oil since autumn, because he trusts him.`,
        voice: `Careful, old-fashioned, apologetic. "Strictly speaking that is forbidden. Mind the third step." "I shall have to write this down. Not today, perhaps."`,
        where: `The watch house on the Gondor bank; the beacon at dawn.`,
      },
      {
        name: `Carandil`,
        look: `25, a beacon warden, dark, slight and handsome, with burned knuckles from helping badly at a forge. Laughs before he has finished the joke.`,
        nature: `Agrees with everyone, promises too much, and works all night to make it true. Fears a silence after a question. Defers to his bride, the smith Mildrith, 27, who is stronger than he is and twice as blunt.`,
        wants: `A life beside this ford with Mildrith.`,
        hidden: `In December he sold the beacon's thirty jars of oil to a friendly carter named Harl. The wardens hadn't been paid for months, and half the silver fed them. The other half bought the wedding cup. The cover blew off the timber in January, and it is wet to the heart.`,
        ties: `Halmir trained him. Mildrith knows that something is wrong and has decided to let him say it himself. She has given him a week.`,
        voice: `Quick, charming, sentences that change direction. "It's fine. It's mostly fine. Which part are you asking about?" "She says yes when I hit the nail and no when I hit the thumb."`,
        where: `The beacon stair, the smithy, the Two Oaths.`,
      },
      {
        name: `Mithiel`,
        look: `An Elf who seems about thirty. Grey cloak, brown hair, bark dust on her hands, and a half-healed burn from wrist to elbow. Trees near her stand a little straighter.`,
        nature: `Patient, exact and polite, and slow to forgive. When she is challenged she explains once and then goes on with what she was doing. Fears that she is enjoying it. Obeys the lords of Lothlórien, who are out of reach.`,
        wants: `To destroy the camp on the island.`,
        hidden: `She and her brother Orodil were sent down the river to count the enemy's boats. Orcs killed him on 9 January, and hunting bands closed the way home. She buried him in this wood and began waking it. Two woodcutters are dead, and she knows it. Each night it takes her longer to remember how to talk to people.`,
        ties: `Shân has asked her twice to stop. She watches Halmir climb the stair and has kept the trees off him. Hates Ulgash, whose arrow killed her brother.`,
        voice: `Clear and courteous, with long pauses. "Did you cut wood here in spring? Then don't walk under the ash trees." "I'm sorry about your cart. They wanted the road back."`,
        where: `The heart of the Whispering Wood, near a young oak and a new grave.`,
      },
      {
        name: `Shân-buri-Shân`,
        look: `About 40, one of the Drúedain, the people villagers call wild men. Short and very broad, with a flat face, deep-set dark eyes and a thin beard like dry moss. Limps from an arrow in the calf.`,
        nature: `Watches a long time, then speaks once. Laughs hugely and seldom. Fears dogs. Trusts whoever returns what they were lent. Defers to his headman, two days east.`,
        wants: `To learn whether the horse people are worth warning, and to get the trees back to sleep.`,
        hidden: `He speaks the Common Speech well and lets people think that he doesn't. He has counted the enemy: twenty score orcs and sixty Men. Eadwig's dogs killed his sister's son. He has found the kennel twice and gone away twice.`,
        ties: `Knows old wagon roads through the hills that no rider remembers. His carved stone grows warm for a friend in danger and takes some of the harm, and he feels the pain of it himself.`,
        voice: `Short, counted, sly. "Big men have many eyes on horses. None on ground." "You ask name. First you ask leg. Good."`,
        where: `A dry hollow under a fallen oak on the south side of the hill.`,
      },
      {
        name: `Harl`,
        look: `44, a carter with a split thumbnail, a soft voice and two very fat mules. People tell him things because he is always busy with a buckle.`,
        nature: `Agrees, helps, slips away. Never asks a question twice. Fears the dark and pays extra for a room with other people in it. Obeys whoever frightened him last.`,
        wants: `To be paid, to go south, and never to hear his name said by that voice again.`,
        hidden: `He sells the hours of watches. He sold those of Sarn Ford in the North last September without knowing who the buyers were. Then he met them. The Black Riders know his name, and now he sells this ford and this hill to Zimran. The light on the hill at the wedding is his lantern. He is making sure that the beacon is wet.`,
        ties: `Bought Carandil's oil and still has a dozen jars under his salt. Is honestly fond of Carandil. A Ranger named Halvorn is hunting him.`,
        voice: `Mild, helpful, always leaving. "No trouble, no trouble. You'll want that strap looked at." "They're good girls. They don't like being shouted near."`,
        where: `The yard of the Two Oaths; the road north on foggy mornings.`,
      },
      {
        name: `Zimran`,
        look: `50, a sea captain from Umbar in the far south, lean and very clean, a coat with silver buttons going green in the damp. Coughs into a folded cloth.`,
        nature: `Courteous to prisoners and merciless about time. Would rather buy a gate than storm it. Fears the Black Riders and doesn't hide it well. Defers to them only.`,
        wants: `One quick, quiet night, and then his own harbour. If he succeeds, his town need send no more of its young people to Mordor.`,
        hidden: `He no longer believes that promise. A fast boat lies ready for him and six of his crew. He has not decided whether to use it before the 7th or after.`,
        ties: `Plays chess with Ceolm, his prisoner. Had Hereric buried properly and has forbidden anyone to tell the father. Is robbed daily by his own orcs.`,
        voice: `Precise, tired, amused. "I don't hate you. I'd like that understood before we begin." "Wet feet, bad bread, and singing. I was told this would be a river."`,
        where: `The island in the Long Reeds, in the one tent with a floor.`,
      },
      {
        name: `Ulgash`,
        look: `An orc tracker, long-armed, grey-skinned, one tusk filed flat, blinking in daylight. Kept in the old kennel behind the hall with an iron on his ankle. He has made it surprisingly tidy.`,
        nature: `Insults first, bargains second, begs never. Clever, vain about his nose, cruel when he is bored. Fears anything with wings. Defers to whoever has the key.`,
        wants: `The key, a cloak against the sun, and one night's start.`,
        hidden: `He let himself be caught in January. He was sick of the war and thought that a cage would be quieter. He knows the date, 7 March, and that a rich man with a red beard sells the horses. He will sell the first fact cheaply and the second dearly.`,
        ties: `Shot an Elf by the river on 9 January, and can smell the other one when the wind is from the wood. On those nights he doesn't sleep. Cheats the kitchen boys at knucklebones.`,
        voice: `Whining, sharp, funny when it hurts. "Smell that? That's your brave captain, that is. Onions and no sleep." "I don't want your pity. I want your boots."`,
        where: `The kennel behind Wulfrun's hall.`,
      },
      {
        name: `Beornoth`,
        look: `66, an eel catcher, small and brown, four teeth, a hat made of otter. His hands shake on land and are steady in a boat.`,
        nature: `Jokes his way round every direct question. Brave on water, a coward in a hall. Fears owing people. Defers to whoever last did him a kindness.`,
        wants: `To die in his own boat, late, after a good supper.`,
        hidden: `On 1 February he saw Eadwig hand horses to orcs. He has said nothing, because Eadwig paid for his wife's burial. He goes to her grave at dusk and tells her about it, aloud.`,
        ties: `The three sick eel catchers in the hall are his cousins. He was with them, and lay down in the boat before the cry came, because his ears had begun to hurt.`,
        voice: `Chatty, sideways, stops dead when he is frightened. "Orcs? Bad tippers. Mind the net." "I see eels. Ask me about eels."`,
        where: `The landing north of Athford; the Long Reeds; the graves at dusk.`,
      },
    ],

    places: [
      {
        name: `The Halifirien`,
        look: `The holy hill: 530 worn steps through black trees, then sky. The beacon stands on a shoulder of rock with a stone hut beside it, its timber dark and slick. Above that is the bare green summit with one low mound. The grass is short all year and nobody cuts it. On a clear day you can see the Great River, and the brown sky beyond.`,
        near: `The watch house is at its foot, the Whispering Wood all round, the next beacon a day's ride east.`,
      },
      {
        name: `The silver door`,
        look: `A smooth face of rock beside step 265. Under stars or moon, fine silver lines come out on it: an arch, seven stars, a ship, and one line of old letters. There is no handle, hinge or keyhole. The rock is slightly warm, and snow never lies on that step.`,
        near: `Halfway up the stair, with a stone bench where the wardens rest.`,
      },
      {
        name: `The Whispering Wood`,
        look: `Oak, ash and fir with moss to the ankle. The trunks creak on still days. Paths end in thickets that weren't there last week. Small stone figures squat at some of the turnings, hands on knees. An axe stands in a stump with new bark grown over half its handle.`,
        near: `Both sides of the border, from the road up to the mountain wall.`,
      },
      {
        name: `The Long Reeds`,
        look: `Miles of yellow reed higher than a rider's head, cut by brown channels that shift each spring. It smells of mud and mint. Herons, leeches, sudden deep water. At night there is sometimes a red light far out, and sometimes a drum, very slow.`,
        near: `A day's walk north of Athford, less by boat. The Great River lies beyond.`,
      },
      {
        name: `The island`,
        look: `A long hump of mud and willows behind a wall of living reed. Sixty flat boats lie upside down in rows. Fires burn in pits so that the light stays low. There is a pen of black horses, a cage on stilts for prisoners, one good tent, and a strip of bare ground that every orc walks round.`,
        near: `Half a night by punt from the southern edge of the reeds. The deep river is on its east side.`,
      },
      {
        name: `Wulfrun's hall`,
        look: `A long timber hall on a green mound, its gables carved with running horses, the gilt worn off where children touch them. Smoky, warm and full of dogs. Forty spears hang by the door, each with a dead owner's name. Three sick men lie nearest the fire, with frost in their beards.`,
        near: `The horse ring and the smithy are below it, the kennel behind, the ford five minutes downhill.`,
      },
      {
        name: `The Two Oaths`,
        look: `A low inn with a door at each end, one painted green for Rohan and one black for Gondor. A chalk line runs down the middle of the floor. Eel pie, barley ale, and twenty people to a room. Bets are settled standing on the line.`,
        near: `On the road, within sight of the ford. The wool barns are across the yard.`,
      },
      {
        name: `Blackmere`,
        look: `White-fenced pasture round a dark round lake, with stables better built than most houses. Two empty stalls are swept daily. In the kitchen a pot for sixty is always on the fire. The black horses are kept behind the hill.`,
        near: `An hour west of Athford. A cattle track runs north from it to the reeds.`,
      },
    ],

    plots: [
      `The beacon that won't burn. Halmir means to inspect the oil on 1 March. Carandil has until then to confess, or to find ninety ounces and a hill's worth of dry wood. Harl still has a dozen of the jars and will not sell. If nobody mends it, six fires burn along the mountains on 8 March and the seventh only smokes. Rohan learns too late, and for the rest of his life Carandil is the man who sold the oil.`,
      `The wood wakes. Each clear night Mithiel sings, and more trees move. They have killed two woodcutters. By 25 February they close the road, with people from the barns inside. They hate axes and fire, and a beacon is both. She could turn them on the orcs, but only if somebody gives her a reason to spare the village. If nobody reaches her, the trees come down to the houses on the night of 7 March.`,
      `The silver door. No craft opens it. A person must lay a hand on the rock and swear something aloud, and mean it. The door holds them to it: whoever breaks that oath sickens as if a Black Rider had touched them. Inside are the ribs of a ship that brought Isildur out of drowned Númenor, cedar, three thousand years dry, and a stair to the summit. It would burn like nothing else on earth. Halmir would weep to see it touched.`,
      `Eadwig's bargain. On 1 March he must bring Zimran twelve black horses and the names of those who guard the hill. Found out, he faces a rope, and four hundred people lose the man who feeds them. Left alone, he opens the cattle track on 7 March in return for a grave. Ceolm can still be saved. So can another prisoner, thin and silent: Eadmer, whom Estrith's raiders left behind in October, if she is in this story.`,
      `The Rider at the doors. On the night of 27 February a Black Rider crosses the river to look at the hill. He walks his horse through Athford and stops at doors, asking in a low voice for the one who sings. Whoever opens falls sick. Somebody in the barns, mad with fear, will tell him about the wood. The sick need kingsfoil, which grows on the summit under the snow. Untended, they die within nine days.`,
      `The hunted people. Seven village men have sworn to bring in a wild man's head for the last raid, which his people had no part in. If Shân dies, his headman closes the hill roads, and when the king finds the main road held against him in March, nobody offers another way. Treated decently, Shân brings his count of the enemy, and later his whole people's help. His price is an answer for his nephew.`,
      `Wulfrun's answer. The king's officer, Osmod, a decent, frightened man, wants the horses by 28 February. On 1 March a rider brings the names of the dead from the western war, and Leofa's is one. He is alive. He ran, and hides among the graves from the 4th. If nobody changes her mind, Wulfrun leads the village to the cave Eadwig has already betrayed, and the ford is empty when the enemy comes.`,
      `The night on the hill. On 7 March boats land at dusk and orcs come up both sides of the stair, with the Black Rider walking behind them. Ten wardens and whoever stands with them must hold 530 steps until the beacon catches. It will cost lives they know. If nobody holds, the hill stays dark, the ford is staked, and six thousand riders meet the enemy in the water with Minas Tirith three days away.`,
    ],
  },
};
