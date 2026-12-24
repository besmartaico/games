// The Christmas Mole — game content.
// Carol melodies are public-domain tunes written as [midiNote, beats].
// Middle C (C4) is MIDI 60. Nothing in here is secret on its own; the
// server decides what each player is allowed to see.

export const TASK_PLAN = ['carol', 'reindeer', 'suspect', 'telephone'];

export const TASK_META = {
  carol: {
    title: 'Name That Carol',
    duration: 600,
    brief: 'A carol has been chopped into single notes and dealt to your phones, three each. Submit them blind. Once every note is in, the notes appear as anonymous tiles on the shared screen (tap any tile to hear it) and each of you gets a private clue for each of your notes. Read your clues aloud, work out the order together, and the host places the tiles. Play what is on the board from the shared screen as often as you like. Only once every tile is in its right place can you name the carol; every wrong name costs 30 seconds.'
  },
  reindeer: {
    title: 'Reindeer Lineup',
    duration: 900,
    brief: 'Nine reindeer stand in a secret order, 1 at the front. Each phone holds true facts about the order. Read your facts out loud, work it out together, and the host arranges the reindeer on the shared screen. Every wrong lineup costs 30 seconds, and the screen tells you how many reindeer were in the right spot.'
  },
  suspect: {
    title: 'Sketch the Suspect',
    duration: 480,
    brief: 'The Naughty Lister did not carry the big present out alone. The accomplice is standing in a line of ten. Each phone holds witness statements that rule faces out: what the accomplice does not wear, who they match, who stood beside them. Read yours aloud, cross faces off together, and the host accuses one. Every wrong accusation costs 30 seconds.'
  },
  telephone: {
    title: 'Telephone',
    duration: 720,
    brief: 'A secret Christmas scene is passed down a secret chain: draw it, describe the drawing, draw the description, and so on. Only the final result is shown. The table agrees on a guess, the host types it in, the original scene comes out beside it, and the host rules. Miss, and the whole chain is shown with names, 30 seconds come off the clock, and a new scene starts with the next person in line. Keep going until one lands.'
  }
};

export const MAX_CAROL_NOTES = 20;
export const NOTES_PER_PLAYER = 3;

export const CAROLS = [
  {
    title: 'Jingle Bells',
    aliases: ['jingle bells'],
    notes: [[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,0.5],[64,4],[65,1],[65,1],[65,1.5],[65,0.5],[65,1],[64,1],[64,1],[64,0.5],[64,0.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2]]
  },
  {
    title: 'Joy to the World',
    aliases: ['joy to the world'],
    notes: [[72,1.5],[71,0.5],[69,1],[67,1.5],[65,0.5],[64,1],[62,1],[60,1.5],[67,0.5],[69,1.5],[69,0.5],[71,1.5],[71,0.5],[72,2]]
  },
  {
    title: 'Silent Night',
    aliases: ['silent night'],
    notes: [[67,1.5],[69,0.5],[67,1],[64,3],[67,1.5],[69,0.5],[67,1],[64,3],[74,2],[74,1],[71,3],[72,2],[72,1],[67,3],[69,2],[69,1],[72,1.5],[71,0.5],[69,1],[67,1.5],[69,0.5],[67,1],[64,3]]
  },
  {
    title: 'Deck the Halls',
    aliases: ['deck the halls', 'deck the hall'],
    notes: [[67,1.5],[65,0.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[62,0.5],[64,0.5],[65,0.5],[62,0.5],[64,1.5],[62,0.5],[60,1],[59,1],[60,2]]
  },
  {
    title: 'We Wish You a Merry Christmas',
    aliases: ['we wish you a merry christmas', 'wish you a merry christmas', 'merry christmas'],
    notes: [[62,1],[67,1],[67,0.5],[69,0.5],[67,0.5],[66,0.5],[64,1],[64,1],[64,1],[69,1],[69,0.5],[71,0.5],[69,0.5],[67,0.5],[66,1],[62,1],[62,1],[71,1],[71,0.5],[72,0.5],[71,0.5],[69,0.5],[67,1],[64,1],[62,0.5],[62,0.5],[64,1],[69,1],[66,1],[67,2]]
  },
  {
    title: 'O Christmas Tree',
    aliases: ['o christmas tree', 'oh christmas tree', 'christmas tree', 'o tannenbaum', 'tannenbaum'],
    notes: [[60,1],[65,1.5],[65,0.5],[65,2],[67,1],[69,1.5],[69,0.5],[69,2],[69,1],[67,1],[69,1],[70,1],[64,2],[67,1],[65,2]]
  },
  {
    title: 'Hark! The Herald Angels Sing',
    aliases: ['hark the herald angels sing', 'hark the herald', 'herald angels sing', 'hark the herald angels'],
    notes: [[60,1],[65,1],[65,1.5],[64,0.5],[65,1],[69,1],[69,1.5],[67,0.5],[72,1],[72,1],[72,1.5],[70,0.5],[69,1],[67,1],[69,2]]
  },
  {
    title: 'The First Noel',
    aliases: ['the first noel', 'first noel', 'first nowell', 'the first nowell'],
    notes: [[64,0.5],[62,0.5],[60,1.5],[62,0.5],[64,0.5],[65,0.5],[67,2],[69,0.5],[71,0.5],[72,1],[71,1],[69,1],[67,2],[69,0.5],[71,0.5],[72,1],[71,1],[69,1]]
  },
  {
    title: 'O Come, All Ye Faithful',
    aliases: ['o come all ye faithful', 'oh come all ye faithful', 'come all ye faithful', 'adeste fideles'],
    notes: [[67,2],[67,1],[62,1],[67,2],[69,2],[62,4],[71,2],[69,1],[71,1],[72,2],[71,2],[69,4],[67,2],[66,1],[67,1],[69,2],[62,2]]
  },
  {
    title: 'God Rest Ye Merry, Gentlemen',
    repeats: true, // the second line ("Remember Christ our Saviour...") has the same tune
    aliases: ['god rest ye merry gentlemen', 'god rest you merry gentlemen', 'god rest ye merry', 'god rest you merry'],
    notes: [[64,1],[64,1],[71,1],[71,1],[69,1],[67,1],[66,1],[64,1],[62,1],[64,1],[66,1],[67,1],[69,1],[71,2]]
  },
  {
    title: 'Good King Wenceslas',
    repeats: true, // "When the snow lay round about..." repeats the first line
    aliases: ['good king wenceslas', 'king wenceslas', 'good king wenceslaus'],
    notes: [[65,1],[65,1],[65,1],[67,1],[65,1],[65,1],[60,2],[62,1],[60,1],[62,1],[64,1],[65,2],[65,2]]
  }
];

// Special "note" value the Naughty Lister can submit instead of a pitch.
export const FART = 0;

export const REINDEER = ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen', 'Rudolph'];

export const TELEPHONE_PROMPTS = [
  'Santa stuck in a chimney',
  'A snowman melting by the fireplace',
  'Reindeer eating all the Christmas cookies',
  'An elf wrapping a cat as a present',
  'Grandma asleep under the Christmas tree',
  'A gingerbread man running from a dog',
  'Santa doing yoga on the roof',
  'A penguin opening presents',
  'A reindeer wearing pajamas',
  'A Christmas tree on roller skates',
  'Mrs. Claus driving the sleigh',
  'A snowball fight between elves',
  'Santa stuck in traffic',
  'An angry snowman holding a hair dryer',
  'Elves on strike with picket signs',
  'Santa eating pizza in the sleigh',
  'A gift box with legs running away',
  'A nutcracker brushing his teeth',
  'Carolers singing to a confused dog',
  'A polar bear in a Santa hat eating ice cream',
  'A reindeer stuck in a Christmas wreath',
  'Santa falling asleep in a bathtub full of candy canes',
  'An elf riding a candy cane like a horse',
  'A snowman sunbathing at the beach'
];

export const TELEPHONE_DRAW_SECONDS = 75;
export const TELEPHONE_TEXT_SECONDS = 45;

// Suspect features. `text` completes "The suspect ...", `neg` is its negation.
export const SUSPECT_ATTRS = [
  { key: 'hat', label: 'Hat', values: [
    { id: 'santa',    short: 'Santa hat',  text: 'is wearing a Santa hat',   neg: 'is not wearing a Santa hat' },
    { id: 'elf',      short: 'Elf hat',    text: 'is wearing an elf hat',    neg: 'is not wearing an elf hat' },
    { id: 'beanie',   short: 'Beanie',     text: 'is wearing a beanie',      neg: 'is not wearing a beanie' },
    { id: 'earmuffs', short: 'Earmuffs',   text: 'is wearing earmuffs',      neg: 'is not wearing earmuffs' },
    { id: 'tophat',   short: 'Top hat',    text: 'is wearing a top hat',     neg: 'is not wearing a top hat' },
    { id: 'none',     short: 'No hat',     text: 'is not wearing any hat',   neg: 'is wearing some kind of hat' }
  ]},
  { key: 'scarf', label: 'Scarf', values: [
    { id: 'red',    short: 'Red scarf',    text: 'is wearing a red scarf',    neg: 'is not wearing a red scarf' },
    { id: 'green',  short: 'Green scarf',  text: 'is wearing a green scarf',  neg: 'is not wearing a green scarf' },
    { id: 'blue',   short: 'Blue scarf',   text: 'is wearing a blue scarf',   neg: 'is not wearing a blue scarf' },
    { id: 'purple', short: 'Purple scarf', text: 'is wearing a purple scarf', neg: 'is not wearing a purple scarf' },
    { id: 'yellow', short: 'Yellow scarf', text: 'is wearing a yellow scarf', neg: 'is not wearing a yellow scarf' },
    { id: 'none',   short: 'No scarf',     text: 'has no scarf',              neg: 'is wearing a scarf' }
  ]},
  { key: 'glasses', label: 'Glasses', values: [
    { id: 'none',   short: 'No glasses',     text: 'wears no glasses',     neg: 'wears glasses' },
    { id: 'round',  short: 'Round glasses',  text: 'wears round glasses',  neg: 'does not wear round glasses' },
    { id: 'square', short: 'Square glasses', text: 'wears square glasses', neg: 'does not wear square glasses' }
  ]},
  { key: 'face', label: 'Facial hair', values: [
    { id: 'clean',    short: 'Clean-shaven', text: 'is clean-shaven',     neg: 'has facial hair' },
    { id: 'mustache', short: 'Mustache',     text: 'has a mustache',      neg: 'does not have a mustache' },
    { id: 'beard',    short: 'Full beard',   text: 'has a full beard',    neg: 'does not have a beard' }
  ]},
  { key: 'nose', label: 'Nose', values: [
    { id: 'red',    short: 'Red nose',    text: 'has a bright red nose', neg: 'does not have a red nose' },
    { id: 'button', short: 'Button nose', text: 'has a small button nose', neg: 'does not have a button nose' },
    { id: 'long',   short: 'Long nose',   text: 'has a long pointy nose', neg: 'does not have a long nose' }
  ]},
  { key: 'mouth', label: 'Expression', values: [
    { id: 'smile', short: 'Big smile',  text: 'has a big smile',          neg: 'is not smiling' },
    { id: 'frown', short: 'Frown',      text: 'is frowning',              neg: 'is not frowning' },
    { id: 'gasp',  short: 'Gasping',    text: 'has an open-mouthed gasp', neg: 'does not have their mouth open' }
  ]},
  { key: 'item', label: 'Holding', values: [
    { id: 'candy', short: 'Candy cane', text: 'is holding a candy cane', neg: 'is not holding a candy cane' },
    { id: 'gift',  short: 'Gift box',   text: 'is holding a gift box',   neg: 'is not holding a gift box' },
    { id: 'bell',  short: 'Bell',       text: 'is holding a bell',       neg: 'is not holding a bell' },
    { id: 'globe', short: 'Snow globe', text: 'is holding a snow globe', neg: 'is not holding a snow globe' },
    { id: 'none',  short: 'Empty hands', text: 'is holding nothing',     neg: 'is holding something' }
  ]}
];

// Adjectives by first letter, for the Naughty Lister's decoy descriptions in Telephone.
// The decoys the Naughty Lister is offered all start with a word beginning with the
// Naughty Lister's own initial: one of the game's tells.
export const ADJECTIVES = {
  A: ['angry', 'awkward', 'ancient'], B: ['bouncy', 'bald', 'bearded'], C: ['cranky', 'clumsy', 'chubby'],
  D: ['dizzy', 'dancing', 'drowsy'], E: ['enormous', 'eager', 'elderly'], F: ['fuzzy', 'frozen', 'fancy'],
  G: ['giant', 'giggling', 'grumpy'], H: ['hungry', 'hairy', 'hiccuping'], I: ['itchy', 'invisible', 'icy'],
  J: ['jolly', 'jittery', 'jumbo'], K: ['kneeling', 'kooky', 'knitted'], L: ['lazy', 'lanky', 'lopsided'],
  M: ['muddy', 'mighty', 'miniature'], N: ['nervous', 'noisy', 'nimble'], O: ['old', 'odd', 'oversized'],
  P: ['purple', 'panicked', 'plump'], Q: ['quiet', 'quirky', 'queasy'], R: ['rusty', 'rowdy', 'rosy'],
  S: ['sleepy', 'soggy', 'sneaky'], T: ['tiny', 'tipsy', 'ticklish'], U: ['upside-down', 'uneasy', 'unlucky'],
  V: ['vain', 'velvet', 'vanishing'], W: ['wobbly', 'wrinkly', 'wet'], X: ['xmas-crazed', 'xylophone-playing', 'x-rayed'],
  Y: ['yawning', 'yellow', 'young'], Z: ['zany', 'zigzagging', 'zombie']
};
