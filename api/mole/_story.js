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

export function pickStory(rnd) {
  const idx = arr => Math.floor(rnd() * arr.length);
  return {
    town: idx(TOWNS), offence: idx(OFFENCES), official: idx(OFFICIALS), reason: idx(APPEAL_REASONS),
    punishment: idx(PUNISHMENTS), toys: idx(TOYS_FOUND), appeals: 3 + Math.floor(rnd() * 9), year: 1994 + Math.floor(rnd() * 28)
  };
}

export function backstory(st, name) {
  return `${OFFENCES[st.offence](name)}. That was ${st.year}. ${name} has been on The List every year since. ${name} appealed ${st.appeals} times; every appeal was denied by ${OFFICIALS[st.official]}, on the grounds that ${APPEAL_REASONS[st.reason](name)}. Somewhere around appeal number ${st.appeals}, ${name} decided that if ${name} was not getting a Christmas, nobody was.`;
}

// winner: 'team' | 'mole'. accusedName: the innocent the room named, if any.
export function ending(st, name, winner, accusedName, byVote) {
  const town = TOWNS[st.town];
  if (winner === 'team') {
    return {
      headline: 'THE ELVES SAVE CHRISTMAS',
      sub: `${name} was the Naughty Lister.`,
      paras: [
        byVote
          ? `${name} was marched to Santa's office at 11:41 p.m., protesting the whole way, and sat in the small chair. Santa did not say anything for a long time. Then he opened the Big Book of Names to a page with a lot of coffee rings on it.`
          : `Nobody quite agreed on a name, but the Elves got the work done so fast that it hardly mattered. The toys were back on the sleigh, and ${name}, standing a little too close to the side door, was asked to sit in the small chair while Santa opened the Big Book of Names to a page with a lot of coffee rings on it.`,
        backstory(st, name),
        `The toys were found ${TOYS_FOUND[st.toys]}. Sprinkle re-tied every bow. The harnesses came untangled with two minutes to spare. The sleigh left at 11:58.`,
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
      `The sleigh left late, half empty, with the harnesses still in a knot and Blitzen facing backwards. Most of the world got something. One town did not.`,
      town.ruined
    ]
  };
}
