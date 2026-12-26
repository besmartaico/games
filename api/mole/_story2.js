// The Christmas Mole — story 2: The Eggnog Incident. Same shape as story 1 (the
// briefing, a chapter per job with a line for solved and failed, the scene before the
// vote, and the two endings). Towns, offences and punishments are shared with story 1.
import { TOWNS, PUNISHMENTS, backstory } from './_story.js';

export const STORY2 = {
  id: 2,
  name: 'The Eggnog Incident',
  briefing: {
    title: 'The Eggnog Incident',
    paras: [
      'At 2:40 a.m. on the twenty-fourth, Santa sat down for his traditional pre-flight eggnog, took one sip, said "now that is a good batch," and fell asleep face-first in the Big Book of Names. Somebody spiked the eggnog with reindeer sedative, the kind that comes in a brown bottle with DO NOT GIVE TO SANTA written on it in three languages. He is snoring. The vet says he will be snoring until roughly Boxing Day.',
      'It did not stop there. Mrs. Claus\'s music box, which plays the launch carol, and without which the sleigh will not so much as twitch, has been taken apart and its pins scattered across the kitchen floor. The reindeer\'s nameplates have been swapped round in the dark. The night\'s route, which lives only in Santa\'s head, is now in a head that is asleep. And the Elf who was supposed to be watching the eggnog was found in the pantry with a mug in his hand and no memory of the last two hours.',
      'Here is the problem. The sedative cabinet opens with an Elf key. Only Elves have keys. So one of you is not an Elf at all. One of you is on The List, and has decided that if Santa is not coming to their house this year, he is not coming to anyone\'s.',
      'Your mission: get the sleigh in the air without Santa. The Elves fly it tonight. Every second you save goes in the Elf pot. Every second you waste goes to the Naughty Lister. When the work is done, Mrs. Claus wants a name.',
      'Name the wrong Elf, and Mrs. Claus gives an innocent a very long, very quiet look while the real Naughty Lister pours themselves a second eggnog from the bottle that was fine.'
    ]
  },
  chapters: {
    carol: {
      time: '3:55 a.m.', title: 'The music box is in pieces',
      paras: [
        'The sleigh does not start with a key. It starts with a carol, the one Mrs. Claus\'s music box has played at the top of the runway every Christmas Eve since before anyone can remember, and the runners glow when they hear it and not otherwise. Tonight the music box is in a bowl on the kitchen table, in pieces, and the pins that play the notes are all over the floor, under the fridge, in the dog.',
        'The Clockwork Elf tied a tag to every pin while he was crying, with a clue to where it goes in the tune, in handwriting that gets worse as the tags go on. Put the carol back together on the shared screen and name it, so Mrs. Claus can hum the rest to the runners if it comes to that. It may come to that.'
      ],
      solved: 'The music box plays. The runners on the sleigh glow a slow, satisfied gold. Mrs. Claus says "that one," puts on her coat, and announces that she is driving, which nobody has the standing to argue with.',
      failed: 'The music box plays something that is nearly a carol. The runners flicker, consider it, and go dark. Mrs. Claus says she will hum it. Mrs. Claus cannot hum. Somebody in the pantry is enjoying this.'
    },
    reindeer: {
      time: '5:20 a.m.', title: 'Nine nameplates, nine wrong reindeer',
      paras: [
        'Somebody went through the stable in the dark and swapped every nameplate, and the reindeer, who read, have each gone and stood under whichever name they liked best. Comet has been Vixen for three hours and is thriving. The sleigh only flies when they are harnessed in the right order, and nobody knows the right order without the names, and the names are wrong.',
        'The stable log is still honest, though, and the stable hand wrote down who stood where, in pieces, on whatever was to hand. Two of the reindeer have refused to move at all and are standing exactly where they should be, out of principle. Work out the rest from the facts on your phones and drag the names into their harness slots on the shared screen.'
      ],
      solved: 'Nine reindeer, nine names, one correct order. Comet gives up being Vixen with bad grace. Blitzen asks for the final order in writing and gets it. The harness clicks shut on the last one with twenty seconds to spare.',
      failed: 'The nameplates go back up, mostly. Two of the reindeer exchange a look. Somewhere over the Atlantic tonight, somebody is going to discover they are in the wrong harness, and it is going to be Blitzen, and he is going to say so.'
    },
    suspect: {
      time: '7:05 a.m.', title: 'Who poured the eggnog?',
      paras: [
        'The sedative cabinet keeps a log. At 1:50 a.m. somebody signed out one bottle, and the signature is a small drawing of a snowman, which narrows it down to everyone. But the night porter saw two figures come back from the cabinet: one with a key, who kept to the shadows, and one carrying the bottle, who went straight into the kitchen and put on an apron.',
        'So the Naughty Lister had help, and the help is one of the ten Elves on kitchen duty, who are now standing in a line by the pantry door insisting they have never heard of eggnog. Each of you holds a witness statement that rules some of them out. Cross off the line on the shared screen until only the accomplice is left, and accuse.'
      ],
      solved: 'The accomplice admits to pouring, "but only the one bottle," which was the whole bottle. They are asked to sit on the flour sacks and think about what they have done. They say they were promised a cut. They say they do not know of what.',
      failed: 'You pointed at the wrong Elf by the pantry door, and then at another one, and now the entire kitchen staff has resigned, twice, and the chief cook is drafting a letter. The accomplice is still in the line, in an apron, looking relieved.'
    },
    telephone: {
      time: '9:30 a.m.', title: 'Santa talks in his sleep',
      paras: [
        'The route for the night has never been written down, because Santa is the only one who ever needed it. It is in his head. His head is on the Big Book, snoring. But he talks in his sleep, and every few minutes he mumbles the next stop, once, and then goes back to snoring.',
        'The Elf by his bed cannot leave, because when they do, he stops. So each stop has to go down the loading bay the old way, Elf to Elf: the first one draws what Santa said, the next describes the drawing, the next draws the description, all the way to the end of the bay. When it gets there, the table agrees on what it is, the host writes it down, and the host decides whether it counts. Miss it, and Santa mumbles another one.'
      ],
      solved: 'The stop is chalked on the loading bay wall, and it is a real place, and somebody has already dragged the right sack to the sleigh. Santa, still asleep, says "good" and rolls over.',
      failed: 'The loading bay wall now says something nobody can read, and underneath, in different chalk, somebody has written "ask Santa." The sleigh team has agreed to go where they went last year and hope.'
    }
  },
  voteChapter: {
    time: '11:30 a.m.', title: 'Mrs. Claus has the glass',
    paras: [
      'The sleigh is on the roof with Mrs. Claus at the reins and Santa strapped in behind her under three blankets, snoring. The work is done, or as done as it is going to get. Mrs. Claus is standing in the kitchen doorway holding the eggnog glass in a freezer bag, and she is not angry, which is worse. She has done this before.',
      'One of you has been in every job tonight, nudging a clue, humming the wrong note, swapping a nameplate, drawing the wrong thing with great confidence. Every bit of mischief left a trace. Think about the slot numbers, the faces, the words. Then say a name.'
    ]
  },
  // winner: 'team' | 'mole'. accusedName: the innocent the room named, if any.
  ending(st, name, winner, accusedName, byVote, extra = {}) {
    const town = TOWNS[st.town];
    const acc = extra.accompliceCaught == null ? '' : extra.accompliceCaught
      ? ' The accomplice from kitchen duty, already on the flour sacks, confirmed everything in exchange for a biscuit.'
      : ' The accomplice from kitchen duty was never caught, and is believed to be somewhere in the pantry, lying low behind the sugar.';
    if (winner === 'team') {
      return {
        headline: 'THE ELVES SAVE CHRISTMAS',
        sub: `${name} was the Naughty Lister.`,
        paras: [
          byVote
            ? `${name} was marched to the kitchen at 11:41 p.m., protesting the whole way, and sat on the flour sacks. Mrs. Claus did not say anything for a long time. Then she put the freezer bag on the table between them and opened the Big Book of Names to a page with a lot of eggnog on it.`
            : `Nobody quite agreed on a name, but the Elves got the sleigh ready so early that it hardly mattered. ${name}, standing a little too close to the bottle that was fine, was asked to sit on the flour sacks while Mrs. Claus fetched the freezer bag.`,
          backstory(st, name),
          `The sleigh left at 11:58 with Mrs. Claus driving, the Elves in the back, and Santa strapped in under the blankets, still asleep.${acc} He woke up somewhere over Greenland, asked what time it was, and was told "Christmas." He said "good" and went back to sleep.`,
          `${town.saved} Mrs. Claus listened to the whole story on the way home, nodded once, and assigned ${name} to ${PUNISHMENTS[st.punishment]}, until further notice.`
        ]
      };
    }
    return {
      headline: 'THE NAUGHTY LISTER GOT AWAY',
      sub: `${name} was the Naughty Lister all along.`,
      paras: [
        accusedName
          ? `You marched ${accusedName} to the kitchen. Mrs. Claus looked at ${accusedName} for a very long time. ${accusedName} looked at the floor. Meanwhile ${name} was in the pantry, pouring a second eggnog from the bottle that was fine, with the sedative cabinet key in one pocket and the night's route in the other.`
          : `Nobody could agree on a name, and by the time the arguing stopped, so had the clock. ${name} drank the last of the good eggnog, said "well, goodnight," and went to bed, and everyone was too busy blaming each other to notice.`,
        backstory(st, name),
        `The sleigh left late, flown by committee, with the music box playing something that was nearly a carol and Santa snoring in the back.${acc} Most of the world got something. One town did not.`,
        town.ruined
      ]
    };
  }
};
