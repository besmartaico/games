// The Christmas Mole — the story around the game: the briefing the Elves get at
// the start, and the two endings. Everything here is text; the engine picks the
// pieces at game start (seeded per room) and writes the ending when the vote closes.

export const BRIEFING = {
  title: 'The night before the night before Christmas',
  paras: [
    'At 3:12 a.m. North Pole time, the alarm on Workshop Door Four went off. Someone has stolen the toys. Not all of them. The good ones. The ones that were already wrapped, with the bows that take Sprinkle from Ribbon Division eleven minutes each.',
    'It did not stop there. The reindeer harnesses have been tangled into one enormous knot. Somebody has doodled in the Big Book of Names. The sugar in the cookie kitchen has been swapped for salt, and Santa, who has had three cookies, is not speaking to anyone.',
    'Here is the problem. The thief had a key. Only Elves have keys. So one of you is not an Elf at all. One of you is on The List, and has decided that if Christmas is cancelled for them, it is cancelled for everyone.',
    'Your mission: get the night\'s jobs done, fast, before the sleigh has to leave. Every second you save goes in the Elf pot. Every second you waste goes to the Naughty Lister. When the work is done, name the Naughty Lister and march them straight to Santa\'s office.',
    'Name the wrong Elf, and Santa gives an innocent a very long, very disappointed look while the real Naughty Lister tiptoes out the side door with the toys.'
  ]
};

// Real towns. Each has what happens there when the Naughty Lister gets away,
// and what happens there when the Elves save the night.
export const TOWNS = [
  { name: 'Gävle, Sweden',
    ruined: 'In Gävle, Sweden, the toys were finally traced to the one place nobody checks: inside the giant straw Yule Goat. The goat was declared evidence and could not be burned down, which is the only thing Gävle does in December. Thousands of residents stood around it on Christmas Eve holding unlit matches, unsure what to do with their hands.',
    saved: 'In Gävle, Sweden, the giant straw Yule Goat burned down on schedule, as is tradition, and everyone went home happy.' },
  { name: 'Hell, Norway',
    ruined: 'The sleigh, running late with half a load, skipped Hell, Norway entirely. The village spent Christmas with nothing under the tree except its famous railway sign, which somebody had unscrewed from the station out of spite. For the first time on record, Hell did not freeze over. It just sort of sat there.',
    saved: 'In Hell, Norway, it froze over right on time, the railway sign stayed on the station, and the tourists got their photo.' },
  { name: 'Drøbak, Norway',
    ruined: 'Drøbak, Norway, home of Santa\'s official post office, received forty thousand letters this year. With the toys gone, the post office sent forty thousand replies that said only: "Ask your parents."',
    saved: 'In Drøbak, Norway, home of Santa\'s official post office, forty thousand letters got forty thousand proper replies, and not one of them said "ask your parents."' },
  { name: 'Tromsø, Norway',
    ruined: 'In Tromsø, Norway, the sun does not rise in December, so the Christmas lights are the only lights. The Naughty Lister\'s haul included the town\'s only crate of spare bulbs. Tromsø spent Christmas in the dark, finding its way around by the glow of seventy thousand phone screens.',
    saved: 'In Tromsø, Norway, where the sun does not rise in December, the Christmas lights came on at four in the afternoon and nobody walked into a lamppost.' },
  { name: 'Odense, Denmark',
    ruined: 'In Odense, Denmark, birthplace of Hans Christian Andersen, the annual Christmas reading of The Little Match Girl was cancelled. Given how that story ends, this was the only good news the town got all day.',
    saved: 'In Odense, Denmark, birthplace of Hans Christian Andersen, the town got through its annual reading of The Little Match Girl with only the usual amount of crying.' },
  { name: 'Mora, Sweden',
    ruined: 'In Mora, Sweden, home of the painted Dala horse, every horse arrived unpainted. Thousands of children unwrapped plain wooden blocks that were, technically, horses.',
    saved: 'In Mora, Sweden, home of the painted Dala horse, every horse arrived red, painted, and recognisably a horse.' },
  { name: 'Rjukan, Norway',
    ruined: 'Rjukan, Norway, sits so deep in a valley that it bolted giant mirrors to the mountain just to get any winter sun. On the way out, the Naughty Lister tilted them two degrees. The town\'s entire Christmas sunlight landed on one confused goat.',
    saved: 'In Rjukan, Norway, the giant mirrors on the mountain stayed pointed at the town square, and the goat kept to the shade.' },
  { name: 'Kiruna, Sweden',
    ruined: 'Kiruna, Sweden, is in the middle of moving the whole town three kilometres east, because the mine underneath it is swallowing the old one. The sleigh, rushed and working from last year\'s list, delivered every remaining present to the old address, which is now a hole.',
    saved: 'In Kiruna, Sweden, which is busy moving the whole town three kilometres east, every present went to the new address and nothing went down the hole.' }
];

// Why NAME ended up on the Naughty List. Each takes the name.
export const OFFENCES = [
  n => `${n} regifted a fruitcake that had already been regifted fourteen times, a North Pole record that still stands`,
  n => `${n} put the Christmas tree up on the first of November and, when challenged, defended it`,
  n => `${n} ate every cookie left out for Santa and blamed a dog that, on inspection, did not exist`,
  n => `${n} sang the wrong words to Jingle Bells, on purpose, for eleven consecutive years`,
  n => `${n} wrapped a present in last year's wrapping paper, ironed flat, and said nothing`,
  n => `${n} opened one present early every single year and re-taped it, badly`,
  n => `${n} peeled the tag off somebody else's gift and wrote "from ${n}" on it in pen`,
  n => `${n} told a seven-year-old cousin the truth about the Tooth Fairy, at Christmas dinner, unprompted`,
  n => `${n} returned a hand-knitted sweater for store credit while the knitter was still in the room`,
  n => `${n} used the Advent calendar as a snack drawer and finished it on the third of December`,
  n => `${n} kept a running list of who gave the worst presents and left it in the bathroom`,
  n => `${n} re-gifted a candle back to the exact person who gave it, in the original bag`
];

export const OFFICIALS = [
  'Snowdrop Pemberton, Head of Naughty List Appeals',
  'Figgy Marzipan, Deputy Keeper of the Big Book',
  'Tinsel Haversham, Director of Second Chances',
  'Nutmeg Featherstonehaugh, Clerk of the Coal Allocation Board'
];

export const APPEAL_REASONS = [
  n => `the handwriting was "aggressive"`,
  n => `${n} spelled "sorry" wrong on every one of them`,
  n => `every letter ended with the words "but to be fair"`,
  n => `each appeal arrived with a fresh complaint about somebody else`,
  n => `${n} addressed them all to "whom it may concern" and Santa took that personally`
];

export const PUNISHMENTS = [
  'untangling the reindeer harnesses by hand',
  'the Ribbon Division, under Sprinkle, who has opinions',
  'replying personally to every child who asked for a pony',
  'the Brussels sprout peeling line',
  'licking the stamps, all of the stamps',
  'reading the Big Book of Names aloud to the reindeer until they fall asleep, every night, for a very long time'
];

export const TOYS_FOUND = [
  'in the Naughty Lister\'s locker, hidden under a single sock',
  'in the reindeer feed bin, which Blitzen had been suspiciously quiet about',
  'stacked neatly in the sleigh, because the Naughty Lister had planned to keep them and then lost track of the plan',
  'in the cookie kitchen, behind the bag that said SUGAR and contained salt'
];

export function pickStory(rnd, storyId) {
  const idx = arr => Math.floor(rnd() * arr.length);
  const id = STORIES[storyId] ? Number(storyId) : DEFAULT_STORY;
  return {
    id,
    town: idx(TOWNS), offence: idx(OFFENCES), official: idx(OFFICIALS), reason: idx(APPEAL_REASONS),
    punishment: idx(PUNISHMENTS), toys: idx(TOYS_FOUND), appeals: 3 + Math.floor(rnd() * 9), year: 1994 + Math.floor(rnd() * 28)
  };
}

export function backstory(st, name) {
  return `${OFFENCES[st.offence](name)}. That was ${st.year}. ${name} has been on The List every year since. ${name} appealed ${st.appeals} times; every appeal was denied by ${OFFICIALS[st.official]}, on the grounds that ${APPEAL_REASONS[st.reason](name)}. Somewhere around appeal number ${st.appeals}, ${name} decided that if ${name} was not getting a Christmas, nobody was.`;
}

// winner: 'team' | 'mole'. accusedName: the innocent the room named, if any.
export function ending(st, name, winner, accusedName, byVote, extra = {}) {
  const S = storyFor(st);
  if (S.id !== 1) return S.ending(st, name, winner, accusedName, byVote, extra);
  const town = TOWNS[st.town];
  const acc = extra.accompliceCaught == null ? '' : extra.accompliceCaught
    ? ` The accomplice from the cocoa line, already standing in the corner, confirmed everything in exchange for a biscuit.`
    : ` The accomplice from the cocoa line was never caught, and is believed to be somewhere in Ribbon Division, lying low.`;
  if (winner === 'team') {
    return {
      headline: 'THE ELVES SAVE CHRISTMAS',
      sub: `${name} was the Naughty Lister.`,
      paras: [
        byVote
          ? `${name} was marched to Santa's office at 11:41 p.m., protesting the whole way, and sat in the small chair. Santa did not say anything for a long time. Then he opened the Big Book of Names to a page with a lot of coffee rings on it.`
          : `Nobody quite agreed on a name, but the Elves got the work done so fast that it hardly mattered. The toys were back on the sleigh, and ${name}, standing a little too close to the side door, was asked to sit in the small chair while Santa opened the Big Book of Names to a page with a lot of coffee rings on it.`,
        backstory(st, name),
        `The toys were found ${TOYS_FOUND[st.toys]}.${acc} Sprinkle re-tied every bow. The harnesses came untangled with two minutes to spare. The sleigh left at 11:58.`,
        `${town.saved} Santa listened to the whole story, sighed, and assigned ${name} to ${PUNISHMENTS[st.punishment]}, until further notice.`
      ]
    };
  }
  return {
    headline: 'THE NAUGHTY LISTER GOT AWAY',
    sub: `${name} was the Naughty Lister all along.`,
    paras: [
      accusedName
        ? `You marched ${accusedName} to Santa's office. Santa looked at ${accusedName} for a very long time. ${accusedName} looked at the floor. Meanwhile ${name} was in the corridor, eating a cookie, with the keys to Workshop Door Four in one pocket and the Big Book doodles in the other.`
        : `Nobody could agree on a name, and by the time the arguing stopped, so had the clock. ${name} slipped out of the side door with the toys, and everyone was too busy blaming each other to notice.`,
      backstory(st, name),
      `The sleigh left late, half empty, with the harnesses still in a knot and Blitzen facing backwards.${acc} Most of the world got something. One town did not.`,
      town.ruined
    ]
  };
}

// A chapter before each job, a line after it that depends on how it went, and the scene
// before the vote. The task's own brief (the practical "how to") is shown beneath the chapter.
export const CHAPTERS = {
  carol: {
    time: '4:02 a.m.', title: 'The workshop has gone quiet',
    paras: [
      'The workshop runs on carols. Nobody knows why; it was built that way. The conveyor belts move when the choir sings and stop when it stops, and the choir has stopped, because overnight somebody fed every page of sheet music through the shredder in Accounts.',
      'All that is left is a heap of single notes swept up off the floor, and a clue stuck to each one in the choirmaster\'s handwriting, written in a hurry and not in order. Put the carol back together, name it, and the belts start. Until then the toys are being wrapped by hand, by Sprinkle, who has started to hum in a way that worries people.'
    ],
    solved: 'The choir takes one breath and the belts lurch into motion. Sprinkle puts down the scissors and weeps openly. Somewhere behind the boilers, somebody who was enjoying the quiet is not pleased.',
    failed: 'The choir hums vaguely and the belts stay still. The toys will be wrapped by hand tonight, by Sprinkle, who has gone very calm. Somewhere behind the boilers, somebody is pleased.'
  },
  reindeer: {
    time: '5:30 a.m.', title: 'The stable door was open',
    paras: [
      'The harnesses have been tangled into one knot the size of a sofa, which is bad, but the knot is not the problem. The problem is that the stable door was left open and nine reindeer have wandered out into the snow and are standing around in whatever order they feel like.',
      'The sleigh only flies when they are harnessed in the right order. Blitzen in particular will only fly from the correct position; Blitzen has a contract. Each of you remembers a thing or two about where everyone stands from last year\'s photo. Between you, it is enough. Get the lineup right or the sleigh spends the night going in circles over Greenland.'
    ],
    solved: 'Nine reindeer, nine harnesses, one correct order. Blitzen checks the contract, finds nothing to object to, and allows himself to be buckled in. The sleigh team starts to breathe again.',
    failed: 'The reindeer are harnessed, but something is off. Blitzen keeps looking over his shoulder at Donner with an expression nobody likes. The sleigh will fly, but it is going to drift, and everyone knows whose fault that is. Nobody says it.'
  },
  suspect: {
    time: '7:15 a.m.', title: 'The big one is gone, and it took two',
    paras: [
      'There is one present that matters more than the rest: the big one, with Santa\'s own tag on it, kept on a shelf by itself. It is gone. The Elf who guards the shelf saw two figures carry it out. One had a key and kept their face turned away. The other, the one who took the heavy end, walked straight into the morning cocoa line afterwards as if nothing had happened.',
      'So the Naughty Lister has an accomplice, and the accomplice is one of the ten Elves in that line. Not one of them will say which, because Elves are loyal and the cocoa is very good. What you do have is witness statements: who the accomplice did not look like, who they matched, who they stood beside. Cross the line off until one is left, and accuse. Catch the accomplice, and the Naughty Lister has to carry the next thing alone.'
    ],
    solved: 'The accomplice in the cocoa line hands the big present back without a word and goes to stand in the corner. Asked who the other figure was, they say only that it was "someone with a key" and that they were promised a cut. The other nine get their cocoa. The Naughty Lister, wherever they are, is now working alone.',
    failed: 'You pointed at the wrong Elf in the cocoa line, and then at another one, and now the whole line is upset, the big present is still missing, and the accomplice is still out there doing the heavy lifting for the Naughty Lister. Santa has been told, and has said "hm."'
  },
  telephone: {
    time: '9:40 a.m.', title: 'The phone lines are cut',
    paras: [
      'Santa\'s orders for the night go out by the oldest system in the workshop: passed from Elf to Elf down the long corridor, because the telephone lines were cut in the night with what the engineers describe as "scissors, probably craft scissors."',
      'So the orders go down the corridor the old way. Each of you gets one go at passing the scene along, by drawing it or by describing a drawing. If the sleigh team at the far end can tell what it was, the night is set. If not, Santa says it again, slower, to the next Elf in line, and the clock keeps running.'
    ],
    solved: 'The scene arrives at the far end of the corridor recognisable, which in this workshop counts as a small miracle. The sleigh team has its orders. The engineers would like it noted that they found the craft scissors.',
    failed: 'By the time the message reached the end of the corridor it had become something else entirely. The sleigh team shrugged and agreed to do what they did last year. The engineers found the craft scissors, which helps nobody now.'
  }
};

export const VOTE_CHAPTER = {
  time: '11:30 a.m.', title: 'Santa wants a name',
  paras: [
    'The work is done, or as done as it is going to get. The sleigh is on the roof. Santa is standing in the doorway of his office with the Big Book of Names under one arm, and he is not angry, which is worse.',
    'One of you has been in every job tonight, slowing it down, nudging a clue, humming the wrong note, drawing the wrong thing with great confidence. Every bit of mischief left a trace. Think about the letters, the numbers, the reindeer. Then say a name, and we march them in.'
  ]
};

// ============ The stories ============
// Story 1 is the one above (the stolen toys). Story 2 is in _story2.js. A room picks one at
// the start; the briefing, chapters, vote scene and endings all come from that story.
import { STORY2 } from './_story2.js';
export const STORY1 = { id: 1, name: 'The Stolen Toys', briefing: BRIEFING, chapters: CHAPTERS, voteChapter: VOTE_CHAPTER, ending };
export const STORIES = { 1: STORY1, 2: STORY2 };
export const DEFAULT_STORY = 2;
export const STORY_LIST = Object.values(STORIES).map(S => ({ id: S.id, name: S.name }));
export function storyFor(st) { return STORIES[st && st.id] || STORY1; }
