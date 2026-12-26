# The Christmas Mole

A hidden-traitor party game for one shared screen and one phone per player.
Lives at `/games/mole/`. Same stack as the rest of the hub: one HTML page,
Vercel functions in `api/mole/`, state in the shared Supabase `games` table,
phones poll every 1.5 seconds.

## The pitch

The family works together through a run of Christmas tasks. Every task is
built so that each player holds a piece of the solution on their own phone,
and the pieces only make sense together. One player is secretly the Naughty Lister.
The Naughty Lister sees the same pieces as everyone else, plus a menu of wrong ones,
and chooses what to show or say. Nobody can see what anyone else's phone says.

## Scoring

- Every task has a time limit and is worth **a point a second**: a six-minute task is worth 360.
- Every second the group uses goes to the **Naughty pot**; every second left when they solve it goes to the **Elf pot**. Fail, and the Naughty Lister takes the whole clock.
- Every task has unlimited guesses, but each wrong answer costs 15 seconds of clock. The clock is the only limit: enough wrong answers run it out.
- Solve it fast and most of the points go to the **Elf pot**. Solve it slowly
  and most of it goes to the **Naughty pot**. The split is linear: finishing at
  exactly half time is 50/50, so under half time the team is winning that task.
- Fail the task (the clock runs out) and the whole clock goes
  to the Naughty Lister.
- Both pots are on the shared screen all game; the clock also floats at the top of every phone once the header scrolls away.
- The host can pause the clock (rehearsals, bathroom breaks): bots, deadlines and the clock all stand still, and no answer or play is accepted until it resumes.

## The accusation

After the last task everyone votes for who they think the Naughty Lister is.

- The name with the most votes is accused. If it is the Naughty Lister: **Team wins**,
  whatever the pots say.
- If it is an innocent: **Naughty Lister wins**, whatever the pots say.
- A tie at the top accuses nobody: the bigger pot wins. A tie there goes to
  the Naughty Lister.

The Naughty Lister votes too and can push the room toward a wrong accusation.

## Flow

1. Host creates a room. Players join by code or QR. Optional: open
   `/games/mole/?tv=CODE` on a TV browser for a shared screen with no player.
2. Host starts. Each phone shows a role card (tap to reveal, tap to hide).
3. Tasks run in order: Name That Carol, Reindeer Lineup, Sketch the Suspect,
   Telephone. Each task: a brief on the shared screen, host taps Begin, the clock
   starts, the group works, the host submits the team's answer, a result screen
   shows the solution and the points.
4. Accusation vote, then the reveal: who the Naughty Lister was, the vote, the pots, and
   a task-by-task recap.

## Tasks

### 1. Name That Carol (10 minutes)
Nobody at the table has headphones, so nobody can hear their own notes. A carol is chopped into single notes. About a fifth of them (at least two) start on the board, locked in their true slots and marked with a pin: nobody holds them and nobody reads a clue for them. The rest are dealt round the table in seat order (slot 1 to seat #1, slot 2 to seat #2, and round again), so with six players everyone holds two or three. A note card shows only its length, as a bar. Elves submit. The Naughty Lister chooses, per note, the true note or a sound in its place: a fart, a cow or a sheep. There are no wrong pitches. The clue stays true either way.

When the last note is in, the shared screen shows the empty slot strip (every slot the same width; slot lengths are never shown) and a workbench of anonymous lettered tiles, each as wide as its note. Anyone can tap a tile to hear it. Each player's phone shows a private clue for each of their own notes: "Tile K comes right after tile B", "Tile F is the very first note". Clues are read aloud, never shown on the shared screen. Every dealt clue is true, and the set always resolves by chaining from a few anchors (no chain deeper than three links, at most two clues hang off a tile). The Naughty Lister alone sees a menu per clue: the full line plus two padded ones that are true but say less ("Tile K comes right after tile B" → "Tile K comes somewhere after tile B" or "Tile K is within 2 slots of tile B"; an anchor becomes "somewhere in the first half" or "somewhere before tile R"), and taps the line they read. Nothing the Naughty Lister can read is false, so clues never contradict each other; a padded clue just leaves the board under-determined, which costs the table time and board checks.

The host drags tiles freely around the workbench to sort them and into the slots to build the melody (every screen mirrors the host's board), and can play what is on the board as often as they like (the TV plays the sound, the host's phone only when no TV is watching). The host can lock a placed tile (green padlock) so it cannot be dragged or bumped, and unlock it again; locks are shared to every screen. The carol cannot be named until every tile is placed and at least two-thirds of them sit in their true slots (the server checks the board the host's phone sends with the name; a board below that is refused with a count of how many notes stand in the right slot, shown on every screen, and without penalty). Then naming the carol solves the task; wrong names cost 15 seconds each. The result says how many notes were tampered with, never which, and shows the final board against the true order: green where a tile stood right, red with the right tile named where it did not.

### 2. Reindeer Lineup (15 minutes)
Nine reindeer stand in a secret order. Each player's phone holds true facts
about the order ("Comet is directly in front of Vixen", "Dasher is in an even
position"). Two reindeer start the round already in their harness slots, locked
and pinned. Facts are read aloud; nothing is submitted and nothing is shown on
the shared screen. There is no menu for the Naughty Lister this round: every
fact is true and everyone holds the same kind. Whatever the Naughty Lister does
with theirs, they do out loud. The host arranges the reindeer (the same drag workbench and
slots as the carol) and submits; a wrong lineup costs 15 seconds and every
screen then shows how many reindeer stood in the right spot (never which). The
puzzle is generated fresh each game and checked to have exactly one solution
with every full fact on the table.

The Naughty Lister cannot read a false fact (one wrong fact would wreck the puzzle).
Where a fact has a softer form, the Naughty Lister's phone offers two lines, both true:
the full fact, or a padded one that says less ("Comet is directly in front of
Vixen" → "Vixen is somewhere behind Comet"; "Dasher is in position 2" →
"Dasher is in one of the first four spots"). Padding drains information from
the puzzle without breaking it, so the table ends up with several candidate
lineups and has to spend checks. The Naughty Lister taps the line they read. They can
also simply read slowly, or not at all.

Every fact, dealt or padded, is phrased from the same pool of two or three
wordings ("directly behind", "in spot 4", "3 apart", "not in an odd-numbered
spot", "in the front half"), so no word marks a line as padded. Weak fact
shapes (front or back half, not next to each other, not leading) are dealt to
innocents too.

### 3. Sketch the Suspect (8 minutes)
A line of ten faces is on the shared screen from the start, numbered 1 to 10.
One is the thief; another is a twin that differs from the thief in exactly one
feature. Each phone holds witness statements, two or so per player, and none
of them simply names a feature: "The suspect is not wearing a red scarf",
"The suspect has the same hat as suspect #4", "Exactly 2 others in the line
have the same nose as the suspect", "The suspect is standing right next to
someone who is holding a bell", "The suspect wears round glasses or wears
square glasses". Each statement rules out between one and six faces; all of
them together leave exactly one. The host can cross faces off on the shared
screen as the table eliminates them, then accuses one. A wrong accusation
costs 15 seconds.

Naughty Lister menu: for each statement the Naughty Lister may read a padded line instead, a true
statement that rules out strictly fewer faces (a subset of what the full line
rules out, so it can never contradict another witness). The deal guarantees
the Naughty Lister at least one statement with a padded form.

### 4. Telephone (12 minutes)
A secret Christmas scene ("Santa stuck in a chimney") is passed down a chain
of players in seat order: draw it, describe the drawing, draw the description,
and so on, one step per player with a short per-step clock. The shared screen
shows only what comes out the other end. The table agrees on a guess, the host
types it in, the original scene appears beside it, and the host rules on
whether it counts (so "Santa in the chimney" is the host's call, not a string
match). A miss costs 15 seconds, shows the whole chain with names, and a new
scene (two words at most: "Melting snowman", "Reindeer yoga") starts with the
next seat in line. The round goes on until a guess lands
or the clock runs out. Only the latest missed chain keeps its drawings on the
shared screen; older ones keep their words.

The Naughty Lister has no special menu here beyond the ready-made decoy descriptions
below. They can draw or write whatever they like, but every missed chain is
shown with names, so a crude sabotage is remembered.

## The tells
Like the TV show, every sabotage leaves a small trace that points at the Naughty Lister. Nothing points at a Naughty Lister who plays clean. Each player has a seat number (join order), shown next to their name everywhere, so the numeric tells can be read.

- **Carol:** notes are dealt round the table in seat order, so a sabotaged tile's true slot number, counted round the table, lands on the seat that held it (slot 14 at a table of six is seat #2). Tile letters are random. A padded clue says "somewhere", "within" or "half"; no dealt clue ever does.
- **Reindeer:** no digital trace. The Naughty Lister holds true facts and no menu; anything misleading is said out loud, and the finale says so.
- **Suspect:** the Naughty Lister's padded lines lean on the suspect whose line number matches the Naughty Lister's seat number ("has the same scarf as suspect #3"), and that suspect is never the thief. Read every statement in full and there is no trace.
- **Telephone:** when the Naughty Lister describes, they are offered three ready-made decoys, each beginning with a word that starts with the Naughty Lister's initial. Drawing leaves no trace.

The game-over screen walks through every round: what the Naughty Lister did and what there was to notice.

## Design rules that keep the Naughty Lister alive

- Nothing on any shared or result screen says who held which piece.
- Honest players will sometimes be wrong too (misheard notes, bad drawing),
  so wrong information is never proof.
- The time-based split means stalling is a sabotage tool with no digital trace.
- Only the end-of-game reveal names the Naughty Lister.

## Env and content

No new environment variables. Content (carols, prompts, reindeer names,
suspect features) lives in `api/mole/_content.js` for now; a Google Sheet
source can be added later the same way Feud and Memory Match do it.

> Names: the traitor is the **Naughty Lister** and the others are **Elves**. In the code the role is still `mole` and the honest side is `team`/`detective`; only the words shown to players changed.

## The story

There are two stories, picked in the lobby (`STORIES` in `_story.js`; story 2 is the default). Story 1, The Stolen Toys: the toys were stolen from Workshop Door Four by someone with a key. Story 2, The Eggnog Incident (`_story2.js`): Santa was put to sleep with spiked eggnog and the Elves must fly the sleigh themselves; the music box, the nameplates, the kitchen line and Santa talking in his sleep stand in for the four jobs. Each story has its own briefing, chapters, aftermaths, vote scene and endings; towns, offences and punishments are shared. The briefing is shown on every screen in the role phase. At game start the engine picks, per room, a real Scandinavian town, an offence, an appeals official, a reason, a punishment and where the toys turn up (`pickStory`). When the vote closes, `ending()` writes the finale from those picks and the Naughty Lister's real name: the Elves save Christmas (and the town is fine), or the Naughty Lister gets away and the town's Christmas is ruined in a town-specific way. Both endings include the backstory of how that player got on The List. The ending lives in `outcome.story`, so it is only ever sent once the game is over.

Between jobs the story continues: `CHAPTERS[type]` gives each task a timed scene shown above its brief, and a `solved` or `failed` aftermath line shown on its result screen; `VOTE_CHAPTER` opens the final vote. They travel with the task view (`task.chapter`) and as `chapter` in the accuse phase.

In the story the face picked in Sketch the Suspect is the Naughty Lister's **accomplice** (the Naughty Lister is at the table, not in the line). The finale says whether the accomplice was caught, from the suspect round's history entry.
