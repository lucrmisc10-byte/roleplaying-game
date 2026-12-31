// A ready-made world: Whiterun, a week after Helgen burned and three days before Harvest's End.
// The people are our own; the world is described in our own words. The player reads text, starts and characters. Only the gamemaster reads behind.

export default {
  id: 'skyrim',
  title: 'Skyrim',
  about: `A dragon has burned a town, something is killing on the plains at night, and two armies are waiting for one city to choose.`,
  text: {
    world: `Whiterun, in the middle of Skyrim, on Sundas (Sunday), the 24th of Last Seed (August), in the year 201 of the Fourth Era. On Middas (Wednesday) the city keeps Harvest's End, when work stops, the taverns pour free and the whole countryside comes in to eat.

Seven days ago the town of Helgen, two days south, burned to the ground in a morning. The people who walked out of it say a dragon did it, a black one. Nobody has seen a dragon in living memory. On Tirdas (Tuesday) a farmer watched something carry off a cow, whole. The guards have been told not to use the word.

Something else is killing on the plains at night. Three people have been found since midsummer, opened up in a way that wolves don't manage. Some blame the Khajiit, the cat-people whose caravans must camp outside every city wall. Others say werewolf, and look at the moons. A silversmith in the market has sold out of small knives.

Skyrim is a cold country of nine holds, each ruled by a jarl, and it is at war with itself. Ulfric Stormcloak, Jarl of Windhelm, killed the High King this year. His friends call it a fair duel and the Empire calls it murder. Half the jarls stand with him and half with the Imperial Legion, and there are families with a son on each side. At Arrow Ford in Second Seed (May), forty-one Legion men marched up the wrong bank into Stormcloak axes, and the river still turns up buckles.

Whiterun has chosen neither. Its jarl, Balgruuf, keeps both armies out of his hold. But his plains grow the best grain in Skyrim, and whoever buys the spare part of this harvest will eat all winter. He will hear both sides in his hall at the feast and give his answer there. Quaestor Cassia Verrane speaks for the Legion. If the Empire breaks here, she says, the elves of the Aldmeri Dominion will come back for what is left. Thane Hjorleif Salt-Cloak speaks for the Stormcloaks, and asks how a Nord can sell bread to people who outlawed a Nord god.

That god is Talos, a man who founded the Empire and was worshipped after his death. Twenty-six years ago the Empire lost most of a war against the Dominion, and the peace treaty banned his worship. The Thalmor, who rule the Dominion, send Justiciars to enforce it. They arrest people who pray to him, and some are not seen again. Whiterun still has his statue standing in the open, with a priest shouting under it from dawn. Justiciar Sanyarie arrived on Fredas (Friday) with eight soldiers in gilded armour and a writ. The statue must be covered before the feast begins.

The city climbs a hill in three steps. The Plains District at the bottom has the gate, the market, the granaries and an inn called the Bannered Mare. The Wind District has the big houses, the statue, and a dead tree that pilgrims still come to see. At the top is Dragonsreach, the jarl's hall, named for a dragon that was once kept in it.

Jorrvaskr, in the Wind District, is a mead hall with a ship's hull for a roof. The Companions live there, fighters for hire who trace themselves back to Ysgramor and the first Nords in this land. The most respected few are called the Circle. To join, you ask, and then somebody hits you to see what you do.

The College of Winterhold, far to the north, teaches magic, and most Nords would rather it didn't. One of its scholars, a Dark Elf called Velyn Othrani, is in the city buying rope and lamp oil. The Thieves Guild works out of Riften and has a hand in most locked rooms. The Dark Brotherhood kills for money. To call it, you lay out a body's bones between candles, stab them with a blade rubbed with nightshade, and say a name. Somebody comes, or nobody does.

Magic is learned like a trade and paid for out of the body. A small light costs a breath. A big spell leaves a person grey and shaking, and trying again too soon can drop them where they stand. Healing closes flesh, but it doesn't bring back the dead. The old Nords had another way, the Voice, in which words of the dragons' language are shouted and the world obeys. One word can take a lifetime to learn.

The dead do not always lie still. The old Nords buried their lords in barrows, and some of those bodies, the draugr, still walk down there with their axes. North of the city is Nine Stair Barrow, beside a round hill that has never been ploughed. Shepherds have moved their flocks away from it. They say they can hear digging.

The law is quick. A punch costs forty gold septims, and a killing costs a thousand or your head. People swear by the Nine gods if they are angry, and by the Eight if a Justiciar is listening. A guest who has eaten at your fire is safe under your roof until morning, and a Nord who breaks that is finished everywhere.

People are saying that Balgruuf has already decided. That he hasn't slept. That the mead will run out by the second toast. That the dragon, if there is one, went north.`,
    style: `Told like something that happened to people you know. Start scenes late, with somebody already talking. Give every room one smell and one thing out of place. Let people joke at bad moments, haggle, interrupt and get names wrong. Violence is fast, clumsy and expensive; the hours after it matter more. Let big things, a dragon, a jarl, a god's statue, be seen from the ground by someone with wet boots. Sentences are short and plain, with a dry laugh somewhere near.`,
    keepOut: `No prophecy, no chosen one, no hero everyone has been waiting for.
Famous people from the games may be talked about and may rule, but they don't take over the story.
No levels, quests, health bars or other game terms.
No sexual violence.`,
  },
  starts: [
    {
      id: 'wings',
      title: `Every horse stops at once`,
      text: `Sundas (Sunday) evening, on the last mile to Whiterun, in a long line of carts going in for the feast. Every horse stops at once. The crickets stop too. Then something very large goes over, so low that the wind of it puts out the lanterns one after another, all the way down the line to you. In the dark a cart has gone over with the driver's legs under it. Two oxen are loose. Three hundred paces ahead, the guards are pushing the city gate shut, and people have begun to run. The sound of wings gets smaller, and then it stops getting smaller.`,
    },
    {
      id: 'blade',
      title: `Blade or story`,
      text: `Morndas (Monday) night in Jorrvaskr, the hall of the Companions. It is hot, it smells of goose fat and wet dog, and you have just finished a plate of their food. In the week of Harvest's End anyone may walk in and eat here, and anyone who eats must pay: three rounds in the yard, or one true story told standing on the table. Asgerd Two-Axe, grey plait, no front tooth, puts a wooden sword down on your left and a full horn of mead on your right. Forty people start to beat the tables with their fists. "Same rule for strangers and for family," she says. "Blade or story?"`,
    },
    {
      id: 'ninth',
      title: `The ninth stair`,
      text: `Sundas (Sunday), close to midnight. The storm caught the road in the open, and five of you are standing in the mouth of Nine Stair Barrow because it is the only roof for miles: a tinker, two sisters with a goose in a basket, a soldier with no badge, and you. Farmers say to stop at the ninth stair. At the bottom is an iron gate with a chain on it, and behind the gate, for some time now, somebody has been digging. It is slow and even, like work paid by the day. It doesn't stop when the tinker calls down a greeting. It doesn't stop when the chain on the gate begins to move.`,
    },
    {
      id: 'amulet',
      title: `Whose is that?`,
      text: `Tirdas (Tuesday) morning, in the square under the statue of Talos. Justiciar Sanyarie has put a soldier in gilded armour at every way out. Nobody leaves until they have given a name and said aloud that there are eight gods. The baker says it. An old woman says it with her eyes on the statue. The big man beside you is next but one, and he is sweating. His hand opens. An amulet of Talos drops on the stones and slides against your boot. The Justiciar turns her head. She heard it, but she didn't see who it came from. "Whose is that?" she asks, quite politely, and looks at you.`,
    },
  ],
  characters: [
    {
      id: 'torunn',
      title: `Torunn Grey-Vow`,
      about: `Once one of the best of the Companions. She can become a wolf, and one man died of it.`,
      text: {
        name: `Torunn Grey-Vow`,
        body: `38, a Nord woman, 183 cm and 84 kg, long in the arm. Brown hair hacked short with a knife. A bite scar on the left shoulder. She carries the beast blood, so she smells and hears far more than other people do, heals fast and is never cold. She sleeps two hours a night at best. Silver burns her skin like a hot pan. Dogs won't come near her. Horses have to be led past.`,
        skills: `One of the finest with a two-handed sword in Skyrim, and at reading a fight before it starts. Tracks by scent. She can turn into a werewolf for a few minutes: terribly strong, very fast, hard to stop. It costs her clothes, speech and most of her control, she may not know friend from enemy, and afterwards she is naked, sick and weak for an hour. Being seen means the hunt or the axe. Can't read. Hopeless at lying, bows, boats and quiet rooms. No spells.`,
        habits: `Chops other people's firewood when she can't sleep, and stacks it by their door before dawn. Smells her food before she eats it, then eats all of it. Tries to make friends with every dog she meets. It hasn't worked yet. Keeps her gloves on at rich tables, because of the silver spoons.`,
        past: `She was a tanner's daughter from Falkreath. At seventeen she walked to Whiterun with her father's skinning knife and asked to join the Companions. Asked for a weapon, she held up the knife, and they laughed for a week. By twenty-five she had held the practice yard against all comers three summers running. There is a song about it in Falkreath that makes her a redhead.

At thirty she was brought into the Circle. She drank the blood that same night, as the others in it had done before her. The blood is a gift from Hircine, god of the hunt, and it claims the soul of whoever drinks it.

Her shield-brother was Hjalti Long-Loaf, a baker's son who fought beside her for twelve years and salted everything twice.

Last autumn, bandits near Ivarstead took six travellers for ransom. The two of them went in at night. Hjalti took a spear in the belly on the stairs. Torunn changed. By morning all the bandits were dead, five of the travellers were alive, and the sixth, a carter called Olf Stone-Boot, was lying by the door. The marks on him were not from a bandit. Hjalti lived for two days. He told everyone who asked that a bear had got in.

In First Seed (March) she told the Harbinger, who leads the Companions, what had killed Olf. He did not send her away. He said her bed would stay made. She put her key on his table and left that night, and took only the sword. Since then she has guarded salt carts.

She has the sword, a wool cloak and 35 septims.`,
      },
    },
    {
      id: 'sabira',
      title: `Sabira`,
      about: `A tomb robber with a curved sword, a stolen pie and a very good look at a dragon's teeth.`,
      text: {
        name: `Sabira at-Rihad`,
        body: `31, a Redguard woman, 168 cm and 61 kg, all of it quick. Dark brown skin, black curls tied up in a yellow scarf, a gold tooth she won and had fitted. Climber's hands, scraped knuckles, small neat ears with too many rings in them. One eyebrow is still growing back from Helgen. She feels the cold and wears two of everything. Eats like a farmhand and never gets heavier.`,
        skills: `Very quick with a curved sword, best with room to move and one opponent at a time. Climbs, squeezes through gaps, opens old locks and finds traps before they find her. Reads enough Old Nordic to tell a curse from a name. Talks a price up or down for the fun of it. Bad against shields and heavy armour, worse at waiting, and she can't keep a straight face through a long lie. Can't swim at all. No magic.`,
        habits: `Orders for two and eats both. Bets on anything: rain, dogs, how long a priest will talk. Bows to the dead before she robs them, and leaves wedding rings where they are. Names her crowbars. Tells the dragon story with gestures. Goes three miles round to use a bridge.`,
        past: `She is from Rihad, on the warm coast of Hammerfell, where disturbing the dead is about the worst thing a person can do. Her mother tells the neighbours that Sabira collects taxes. At six she fell down a well and spent a night in it, up to the chin, singing to keep the bucket boy awake. She has not been in water above the knee since.

At nineteen she opened her first tomb, for a bet, and came out with a gold cup and a bat in her hair. She has done fourteen since, in three countries. She has been rich four times. The longest lasted from one harvest to the next, and included a horse, a balcony in Sentinel and a husband called Idrin, a ship's cook. They parted over the horse. He still sends customers her way, and takes a tenth.

Seven days ago she was in Helgen, trying to sell a silver burial mask to an innkeeper who kept saying it looked like his brother. Then the roof came off. The dragon put its head down into the street about as far away as the other side of a barn, and she saw its teeth: black at the root, longer than her forearm, with a piece of somebody's door stuck between two of them. She walked out by the north gate with one eyebrow, no mask and the innkeeper's leek pie. She has told it in four taverns since. In three they laughed. In the fourth they asked her to do the voice.

Two nights ago, at dice, she won a goatskin map of Nine Stair Barrow from a Breton called Perrin Doucet. It shows nine stairs, a gate, a long hall, and a ring drawn round the hill next door. Perrin was cheating at the time. He has since worked out that she was too, and he wants it back. He has two large cousins.

She has the map, the sword, sixty feet of rope, two crowbars called Patience and Mother, and 12 septims.`,
      },
    },
    {
      id: 'ciravel',
      title: `Ciravel of Lillandril`,
      about: `A High Elf healer who deserted the Thalmor. His old job was keeping prisoners alive.`,
      text: {
        name: `Ciravel of Lillandril`,
        body: `84, a High Elf man, which is young for his people; a human would guess thirty. 198 cm and 76 kg, golden skin, amber eyes, pale hair he dyes brown with walnut juice. It comes off on pillows. Nothing hides the height. An old burn runs up one side of his neck. Thin from bad meals, feels the cold badly, and can be knocked down by any farmhand.`,
        skills: `A superb healer. He can close a deep wound with his hands in a minute, set bone, slow a poison, and tell by touch where someone has been hurt before. One such healing leaves him cold and dizzy; a second within the day may put him on the floor. He can raise a ward that stops arrows or fire for a few breaths, and calm one person for a minute, who will know afterwards that it was done. Reads six languages. Bad with weapons and horses, no spells that harm.`,
        habits: `Washes his hands before and after everything, meals included. Asks permission before he touches anyone. Hums scales while his hands are busy. Says please to dogs. Peels apples in one long strip. Leaves the door of any room he sleeps in open by a hand's width, whatever the weather.`,
        past: `He grew up in Lillandril, a white city by the sea on Summerset, the third child of a glassmaker. The Thalmor paid for his schooling as a healer. In return he owed them forty years.

They posted him to Northwatch Keep, a fort on Skyrim's north coast that is on no public map. Talos worshippers were questioned there. His work was to heal them in the evening so that they could be questioned again in the morning. He did it for three years. The other officers thought him good company, and he won the card table most winters.

Hakon Reed-Cutter made baskets in Morthal. Ciravel healed him on thirty-one evenings. Hakon talked while it was done, mostly about how to choose willow, and never once asked for anything. On the thirty-second evening Ciravel wheeled a flour barrel past two guards, who held the door for him, and down to a fishing boat. Hakon was in the barrel. On the beach at Dawnstar, Hakon got out, looked at him for some time, and spat on his boots. Then he told him to cover his hair, because people were looking. They have not met since.

That was two winters ago. Ciravel went to the College of Winterhold, which asked no questions, and mended students. They blew themselves up often and brought him cheese. One of them, a loud young Orc called Mazgul, taught him to swear in four languages and to skate. In Sun's Height (July) a Thalmor adviser came to live at the College. Ciravel left the same night by the kitchen stairs, with Mazgul holding the door and telling him he was walking wrong.

There is a writ out for him now, with 500 septims on it. The drawing is a good one.

He has a bag of dressings and herbs, a grey hood, a pair of bone skates and 60 septims.`,
      },
    },
  ],
  behind: {
    note: `The grain for sale is sand. It spoiled, and the reeve has hidden it. Whichever side wins it will think it was tricked, and will have its reason to take Whiterun.

Clock. Morndas night: another killing on the plains. Tirdas morning: the Justiciar's count in the square. Tirdas midnight: 300 Legion men in farm coats reach the Falkreath road. Middas at dusk: the statue must be covered and the feast begins. Second toast: the Justiciar speaks. Third toast: the cook kills both envoys. Midnight: the reeve burns the Old Granary, and a black dragon wakes another in the round hill by Nine Stair Barrow. That one ruled this plain once and has never heard that he lost it.

Everybody has one piece and a decent reason to be quiet. Let pieces meet early and in small ways: sand in a boot, a crust in an officer's pocket. Any one of these can be stopped, and stopping one moves the others. None needs the player character; all go on without them. If the player's own past touches the barrow, Helgen, the Companions or the Thalmor, use it.`,
    people: [
      {
        name: `Halvdan Oat-Beard`,
        look: `57, Nord, the jarl's reeve of granaries. Big, soft, sandy beard, a ring of fourteen keys. Barley dust in his eyebrows. Has lost weight, and his belt has two new holes.`,
        nature: `Agrees with everyone and then does nothing. Gets loud and jolly when cornered. Fears being looked at by the jarl in silence. Defers to anyone with a list.`,
        wants: `To reach Middas midnight without anyone opening a sack in the Old Granary.`,
        hidden: `In spring he was given 300 septims to mend the granary roof. He spent it on a healer for his wife, Inga, who died anyway. In Sun's Height the rain came in on the early barley and four thousand sacks went black. For six weeks he has been filling sacks with river sand under a hand of good barley. He means to burn the building on feast night and let people blame a dragon.`,
        ties: `Pays a young loader called Kari double to help him and to say nothing. Thora Barley-Hand sat with his wife at the end, and he can't meet her eye.`,
        voice: `Hearty, full of proverbs he gets slightly wrong, laughs before the end of his own sentences. "A full barn has no ears, eh? That's what my father said, or something near it." "Not that door, friend. Rat poison. Terrible stuff, I wouldn't send my own mother in."`,
        where: `The granaries in the Plains District by day. After midnight, by the river with a handcart.`,
      },
      {
        name: `Cassia Verrane`,
        look: `44, Imperial, quaestor of the Legion. Small, upright, cropped black hair going white on one side. Red cloak brushed every morning. Never leaves food on a plate.`,
        nature: `Goes straight at a problem and gives people the bad news first. When angry she becomes exact. Fears waste and crowds round a bread cart. Defers to written orders, and is starting to hate that.`,
        wants: `To win the grain honestly, so that she never has to break a seal in her case.`,
        hidden: `The forty thousand septims she has offered don't exist; the chest upstairs is full of Legion promises to pay. The sealed order tells her to take the granaries by force if she is refused, and 300 men are on their way. At seventeen she lived through the sack of the Imperial City on glue and rats, and keeps crusts in her pockets. The order that sent her men up the wrong bank at Arrow Ford has her signature on it. She never wrote it. Nobody believes her, and lately she checks her own handwriting.`,
        ties: `Fought in the same line as Hjorleif at the Red Ring when she was eighteen. He gave her his bread. They haven't mentioned it.`,
        voice: `Short sentences, numbers, no softening. Dry when tired. "That's eight days' bread for a cohort. You're standing on it." "I'd like to be liked, but I've a supply column to feed first."`,
        where: `An upstairs room at the Bannered Mare, with two guards and a locked case.`,
      },
      {
        name: `Hjorleif Salt-Cloak`,
        look: `58, Nord, thane from the coast east of Windhelm. Wide, white beard in two plaits, one deaf ear. Wears a Legion belt with the badge filed off.`,
        nature: `Slow to anger and then impossible to stop. Tells stories instead of answering. Fears being pitied. Defers to Ulfric in public, and to old women everywhere.`,
        wants: `Grain for the east, where children will go hungry first, and no fight on Whiterun's ground.`,
        hidden: `He tells people his son Skarde fell at Arrow Ford. Skarde ran. The penalty is death, and Hjorleif himself signed the list of deserters without reading it out. He pays a boatman for news and has had none. Skarde is in Whiterun, calling himself Kari, loading sacks four streets away.`,
        ties: `Led the Stormcloaks at Arrow Ford against Cassia's men. Likes her more than most of his own side. Asgerd Two-Axe once beat him in a drinking match and he has a scar to show for it.`,
        voice: `Rumbling, unhurried, turns his good ear to people. Calls everyone under fifty "lad" or "girl". "I'll tell you about a man who sold his boat to buy a sail." "Say that again, on this side, and think about it on the way round."`,
        where: `A cousin's house in the Wind District, or on the bench under the dead tree.`,
      },
      {
        name: `Sanyarie`,
        look: `118, High Elf, Thalmor Justiciar. Black and gold robes, a travelling inkstand, gloves of very soft leather. Tall enough to stoop at every door in the city. Dark under the eyes.`,
        nature: `Courteous, patient, and does exactly what she has said she will do. Punishes lies harder than defiance. Fears disorder and her own superiors. Defers to procedure, even when it is stupid.`,
        wants: `The statue covered without a riot, and neither army fed well enough to win.`,
        hidden: `Her orders are to keep the war going. The false order that sent Cassia's men up the wrong bank at Arrow Ford was written in her office, and she sealed it. She has been reading Cassia's post and knows the Legion's chest holds only paper. She will say so in front of everyone at the second toast. Her younger brother was burned alive at the Red Ring, and she holds that one more such war would kill more than any number of cells. She has asked twice to go home. Both times she was sent a commendation. At night she feeds a yellow dog under the bridge at Dragonsreach.`,
        ties: `Finds Cassia sensible. Is being lied to by her own sergeant, who drinks with the guards. Hjorleif reminds her of her father, which annoys her.`,
        voice: `Full, finished sentences, very polite, asks the same question again in the same tone. "I did not ask whether he was a good man. I asked where he was standing." "Please sit. People remember better sitting."`,
        where: `Guest rooms in Dragonsreach. In the square from the ninth hour.`,
      },
      {
        name: `Asgerd Two-Axe`,
        look: `52, Nord, thirty years a Companion. Grey plait, front tooth gone, forearms like fence posts. A new bandage under her left sleeve that she calls a kitchen burn.`,
        nature: `Laughs first, hits second, sulks for an hour and forgives. Tests strangers by insulting them. Fears outliving the young ones. Defers to the Harbinger and nobody else.`,
        wants: `To keep one stupid boy alive and the name of Jorrvaskr clean.`,
        hidden: `The thing on the plains is Vigfar, twenty, a new recruit. He followed the Circle one night to the cave under the Skyforge and drank what was left in the bowl. Unlike them, he can't choose when he turns. Asgerd has known since the second body. She chains him in an old smokehouse by the river, and on the worst nights he breaks the chain. She has told nobody in the Circle, because she knows what they would have to do.`,
        ties: `Raised Vigfar's mother, more or less. Drinks with Josten the silversmith on Loredas and likes him.`,
        voice: `Loud, rude, warm, swears by body parts of Ysgramor. "Ysgramor's hairy arse, who taught you to stand?" "Eat. You can hate me with your mouth full."`,
        where: `Jorrvaskr, mostly the yard. Gone from midnight until dawn, with mud on her boots after.`,
      },
      {
        name: `Josten Vane`,
        look: `41, Breton, silversmith, six weeks in the city. Neat, balding, burn marks on his thumbs. Walks with a stick. Whistles through his teeth at fine work.`,
        nature: `Avoids quarrels and remembers all of them. Gives credit to the poor. Fears dogs barking at nothing. Defers to priests.`,
        wants: `To find what kills on the plains and put it down before the feast crowd goes home in the dark.`,
        hidden: `He belongs to the Silver Hand, who hunt werewolves. Three years ago his wife Elise was killed on the road to Dragon Bridge, and he was under the cart with his leg broken. He has four friends in the hills and a cage. They want to burn Jorrvaskr with everyone in it. He has argued them down to one wolf, and they have given him until Middas. The stick has a silver blade inside.`,
        ties: `Has followed the tracks to the smokehouse twice and seen Asgerd's boot prints. He hasn't told his friends.`,
        voice: `Soft, precise, apologises before he disagrees. "Forgive me, but wolves leave the liver." "That's a good clasp. Somebody loved whoever wore that."`,
        where: `A stall in the market, a rented room above the fletcher.`,
      },
      {
        name: `Velyn Othrani`,
        look: `140, Dark Elf, scholar of the College of Winterhold. Thin, ash-grey, ink on his lip from chewing pens. Fine boots ruined by clay. Hands wrapped in rag.`,
        nature: `Lectures when frightened and corrects people when ashamed. Never raises his voice. Fears being thought a coward, with cause. Defers to nobody, and it shows.`,
        wants: `Strong rope, six steady people, and for none of them to ask why he is in such a hurry.`,
        hidden: `Ten days ago he and his student Ashild, 22, opened the lower gate of Nine Stair Barrow. The dead came up. He got out, dropped the gate and heard her calling behind it. He has told people she went home to Winterhold. He goes back every night to listen, and has seen the stone that says what lies in the hill beside it. He told the jarl's court a dull version, and they thanked him.`,
        ties: `Ashild's father, a fisherman, sold a boat to send her to the College. He is due in Whiterun for the feast, to see her.`,
        voice: `Dry, clause upon clause, then one short sentence that gives him away. "The burial is of the Merethic period, as anyone could see, provided anyone looked. Nobody looks." "She was very quick. Is. Pass me the oil."`,
        where: `A corner table at the Bannered Mare till dusk, then the road north.`,
      },
      {
        name: `Maelle Dorvane`,
        look: `46, Breton, hired cook for the feast. Round, pink, quick, sleeves always rolled. Wraps her right wrist before she carves. Her own knives in a leather roll nobody may touch.`,
        nature: `Cheerful, bossy, feeds anyone who looks unhappy. Goes very still when something is wrong. Fears the day she drops a knife. Defers to nobody in a kitchen.`,
        wants: `To cook the best meal of her life, do one last job, and be allowed to stop.`,
        hidden: `She is Dark Brotherhood, twenty years. The contract is both envoys, at the same table. She won't use poison: she says it's an insult to food. She plans to carve at the high table and use the carving knife. The wrist is failing, and some mornings she can't close the hand. In the family, people who can't work are not pensioned off. She has 2,000 septims buried at Honningbrew and has priced a small inn in Bruma.`,
        ties: `Buys eggs from Thora and likes her. She hasn't been told that Thora is the client. Vigfar carries her water and eats her scraps.`,
        voice: `Chatty, tender, all food, with a cold line now and then said just as kindly. "Sit down, my duck, you're the colour of dough." "Never saw at a joint. Find the gap and it lets you in."`,
        where: `The kitchens of Dragonsreach. At dawn, the market, pressing things with her thumb.`,
      },
      {
        name: `Thora Barley-Hand`,
        look: `66, Nord farmer and widow. Small, brown, bent, a man's hat. Two pairs of men's boots by her door, cleaned. Brings eggs to the city in a basket lined with hay.`,
        nature: `Says little and finishes every job. Kind to animals and children, short with officers. Fears the quiet after supper. Defers to nobody since spring.`,
        wants: `To sit at the back of the feast on Middas and see it done.`,
        hidden: `Her sons Eyvind and Rolf died at Arrow Ford, one on each side, forty paces apart. She laid out the bones the Legion had sent home, which may not even be Eyvind's, and named the two commanders. She paid 312 septims in egg money and her wedding silver. It hasn't crossed her mind what both armies will do to the city if their envoys die in it. If somebody made her see it, she would want it stopped, and it isn't easy to stop.`,
        ties: `Sat with Halvdan's dying wife. Gives Kari the loader his dinner, because he has Rolf's ears.`,
        voice: `Few words, weather, long gaps. "Rain by noon. You'll want a hat." "They sent a letter. It had the wrong colour hair in it."`,
        where: `Her farm, half a mile south of the gate. The market on Morndas and Middas.`,
      },
      {
        name: `Zahrasha`,
        look: `60, Khajiit, leads a caravan of nine. Smoke-grey fur, one torn ear with a gold ring, a Nord fisherman's jersey much too big for her. Always has tea on.`,
        nature: `Bargains for pleasure and never cheats a poor person. Goes cold when her people are threatened. Fears a mob with torches; she has seen two. Defers to age.`,
        wants: `To trade through the feast, keep her nine alive, and be gone before the first snow.`,
        hidden: `She passes work along for the Thieves Guild. The job now is the Legion's treasure chest at the Bannered Mare, on feast night, and the thief sent from Riften is in the city jail for biting a guard. She needs somebody who can walk through the gate. The jersey belonged to her husband Orm. She buried him with an amulet of Talos, and sells others at cost from under the tea.`,
        ties: `Halvdan buys sleeping powder from her. Farmers are saying her people did the killings, and somebody has left a dead cat on the wagon step.`,
        voice: `Calls herself "this one", teases, sharp about money, answers with a price. "This one sells tea. For questions, tea is extra." "You haggle like a man giving blood. Sit. Again."`,
        where: `The caravan camp outside the gate, under the wall. She isn't allowed inside.`,
      },
    ],
    places: [
      {
        name: `Dragonsreach`,
        look: `The jarl's hall at the top of the city: a long stair over running water, then a room like the inside of a ship, with a fire pit you could roast an ox in. On feast night there are 200 seats. The back door opens on a stone porch where a dragon was once chained; the yoke is still there, and the great chains still run. The kitchens are below, hot and full of steam.`,
        near: `The top of the Cloud District. One steep stair down to the statue of Talos.`,
      },
      {
        name: `Jorrvaskr and the Skyforge`,
        look: `A mead hall under an upturned ship. Long tables round a fire, split benches, a dog asleep in the way. The yard behind has straw men and old blood in the sand. Above it a stone eagle spreads its wings over the forge. Below it is a face of bare rock, where the snow never settles.`,
        near: `Wind District, a few steps from the statue.`,
      },
      {
        name: `The statue of Talos`,
        look: `A stone king three times a man's height, sword down, standing on a snake. Pilgrims have worn one toe smooth. The priest preaches from dawn till he is hoarse, and water runs in channels round the square. This week there are flowers there in the mornings, and by noon the soldiers have swept them up. Opposite is the great dead tree, struck by lightning.`,
        near: `The middle of the Wind District, between Jorrvaskr and the stair to Dragonsreach.`,
      },
      {
        name: `The Old Granary`,
        look: `A tall timber barn on stone feet against the south wall, with one new padlock. Inside it is dim and cool, and sacks are stacked to the beams. It smells a little sour, of cellar, not of barley. There are pale grains on the floor that don't crush under a heel. A ladder goes up to a loft with a blanket, a candle end and a carved wooden boat.`,
        near: `Plains District, behind the market. Two sound granaries stand next to it, close enough to catch.`,
      },
      {
        name: `The Bannered Mare`,
        look: `The big inn on the market: a square fire in the middle, smoke in the rafters, rooms on a gallery above. Legion men drink on the left this week and Stormcloak men on the right, with a row of empty stools between them and one very tired bard. The walls upstairs are thin. Everybody in the city comes through once a day.`,
        near: `The market in the Plains District, two streets from the gate.`,
      },
      {
        name: `The caravan camp`,
        look: `Three round tents and two wagons under the city wall, carpets laid straight on the grass, small brass lamps, a kettle that never goes off the fire. Things from everywhere are for sale: Hammerfell pepper, a child's shoe, moon sugar if you know how to ask. At night two of the nine stand guard with bows. The gate guards spit on that side.`,
        near: `Outside the main gate, on the farm road. Thora's farm is in sight.`,
      },
      {
        name: `Nine Stair Barrow and the round hill`,
        look: `Black stones on a bare slope, nine steps down, an iron gate. Below are burial halls with shelves for the dead, many of them empty, and a curved wall of claw-shaped writing that hums if you stand close. Cold air comes up smelling of fresh earth. Next door is the hill, perfectly round, with yellow grass on it and no rabbit holes. After dark, the ground can be felt through a boot sole, thudding.`,
        near: `Five miles north of the city, over open grass. The shepherds' hut beside it is empty.`,
      },
      {
        name: `The Western Watchtower`,
        look: `A round stone tower, half of it fallen, on a rise with nothing round it. Six guards, a signal fire, a pot of onions. From the top you can see the whole plain, the barrow, the road round from Falkreath and anyone moving on it. The guards play dice for the onions.`,
        near: `Two miles west of the city, on the road.`,
      },
    ],
    plots: [
      `The harvest is sand. At the feast the jarl will sell four thousand sacks that aren't there. Halvdan means to burn the Old Granary at midnight, with Hjorleif's lost son asleep in the loft. If nobody steps in, the son dies under a false name, the fire jumps and takes a third of the city's real bread, and by Evening Star people are eating seed corn. If it comes out before the feast, there is a riot by noon.`,
      `Two throats at one table. Maelle will carve for the envoys and kill both on the third toast. Killing a guest at a Nord table is the worst thing a house can be guilty of, and it will be Balgruuf's house. Both armies march within the week. Thora paid for it and could ask for it to stop, but the Brotherhood doesn't give refunds, and Maelle has to come home with something or not come home.`,
      `The one under the hill. In the night after the feast a black dragon passes over the round hill and speaks, and Golkrenlok climbs out, thin, filthy and laughing. He lands on the broken watchtower and says it so the whole city hears: the plain is his, and its jarl will walk out and kneel. He is vain, remembers every insult, and will talk for hours to anyone who dares. If nobody has knelt by the second dusk, he starts on the farms.`,
      `The woman who carries stones. The draugr are tunnelling into the hill to free the dragon, and they ignore anyone who is carrying a stone. So Ashild has lived ten days among them, working, on dripping water and candle ends. She has heard them say the dragon's name. She can last until about Middas. Velyn could reach her, if he told the truth and got help. If nobody goes down, she is in the tunnel when the hill opens.`,
      `The boy in the smokehouse. Vigfar turns again on Morndas night, and on feast night, with the roads full of drunk families walking home. Josten has to give his friends a wolf by then or they set fire to Jorrvaskr during the toasts. Asgerd will stand in the door against any of them. It costs Vigfar his life, or the Companions their secret, or Josten his friends. If nobody chooses, it costs a dozen farm people on the south road.`,
      `The covered god. By dusk on Middas a sheet must hang over Talos. Forty Nords have sworn to stand in front of him, most of them old, and one is a guard captain's mother. Sanyarie has eight soldiers and will not bend, and she will not strike first. Somebody will throw something. If nobody finds another way, seventeen people die in the square, two of them Thalmor soldiers, and the Dominion gets the insult it can use for years.`,
      `The richest chest in Skyrim. The Thieves Guild, down on its luck, has staked its last good money on robbing Cassia's chest while the whole inn is at the feast. Zahrasha needs hands inside the walls by Tirdas night. There are two guards, three locks and no gold, only paper promises. Whoever opens it can prove the Legion can't pay. Cassia would kill to stop that, the Stormcloaks would pay for it, and the Guild will think its thief kept the gold.`,
    ],
  },
};
