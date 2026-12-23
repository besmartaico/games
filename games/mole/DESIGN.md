# The Christmas Mole

A hidden-traitor party game for one shared screen and one phone per player.
Lives at `/games/mole/`. Same stack as the rest of the hub: one HTML page,
Vercel functions in `api/mole/`, state in the shared Supabase `games` table,
phones poll every 1.5 seconds.

## The pitch

The family works together through a run of Christmas tasks. Every task is
built so that each player holds a piece of the solution on their own phone,
and the pieces only make sense together. One player is secretly the Mole.
The Mole sees the same pieces as everyone else, plus a menu of wrong ones,
and chooses what to show or say. Nobody can see what anyone else's phone says.

## Scoring

- Every task has a time limit and is worth **a point a second**: a six-minute task is worth 360.
- Every second the group uses goes to the **Mole pot**; every second left when they solve it goes to the **Team pot**. Fail, and the Mole takes the whole clock.
- Every task has unlimited guesses, but each wrong answer costs 30 seconds of clock. The clock is the only limit: enough wrong answers run it out.
- Solve it fast and most of the points go to the **Team pot**. Solve it slowly
  and most of it goes to the **Mole pot**. The split is linear: finishing at
  exactly half time is 50/50, so under half time the team is winning that task.
- Fail the task (the clock runs out) and the whole clock goes
  to the Mole.
- Both pots are on the shared screen all game; the clock also floats at the top of every phone once the header scrolls away.
- The host can pause the clock (rehearsals, bathroom breaks): bots, deadlines and the clock all stand still, and no answer or play is accepted until it resumes.

## The accusation

After the last task everyone votes for who they think the Mole is.

- A majority (more than half of all players) on the right person: **Team wins**,
  whatever the pots say.
- A majority on the wrong person: **Mole wins**, whatever the pots say.
- No majority: the bigger pot wins. A tie goes to the Mole.

The Mole votes too and can push the room toward a wrong accusation.

## Flow

1. Host creates a room. Players join by code or QR. Optional: open
   `/games/mole/?tv=CODE` on a TV browser for a shared screen with no player.
2. Host starts. Each phone shows a role card (tap to reveal, tap to hide).
3. Tasks run in order: Name That Carol, Reindeer Lineup, Sketch the Suspect,
   Telephone. Each task: a brief on the shared screen, host taps Begin, the clock
   starts, the group works, the host submits the team's answer, a result screen
   shows the solution and the points.
4. Accusation vote, then the reveal: who the Mole was, the vote, the pots, and
   a task-by-task recap.

## Tasks

### 1. Name That Carol (10 minutes)
Nobody at the table has headphones, so nobody can hear their own notes. A carol is chopped into single notes and dealt three to a phone. A note card shows only its length, as a bar. Detectives submit. The Mole chooses, per note, the true note or a sabotage (wrong pitch, or the fart); a sabotaged note also comes with a false clue.

When the last note is in, the shared screen shows the empty slot strip (every slot the same width; slot lengths are never shown) and a workbench of anonymous lettered tiles, each as wide as its note. Anyone can tap a tile to hear it. Each player's phone shows a private clue for each of their own notes: "Tile K comes right after tile B", "Tile F is the very first note". Clues are read aloud, never shown on the shared screen. Every dealt clue is true, and the set always resolves by chaining from a few anchors (no chain deeper than three links, at most two clues hang off a tile). The Mole alone sees a menu per clue: the true line plus two misleading ones that are only slightly off (one slot over, the direction flipped, or the same distance measured from a neighbouring tile), and taps the line they read. A misleading line shows up at the table as a contradiction or an orphaned slot, never as an obviously wrong clue.

The host drags tiles freely around the workbench to sort them and into the slots to build the melody (every screen mirrors the host's board), and can play what is on the board as often as they like (the TV plays the sound, the host's phone only when no TV is watching). The carol cannot be named until every tile sits in its true slot (the server checks the board; a wrong board is refused without penalty). Then naming the carol solves the task; wrong names cost 30 seconds each. The result says how many notes were tampered with, never which.

### 2. Reindeer Lineup (8 minutes)
Nine reindeer stand in a secret order. Each player's phone holds true facts
about the order ("Comet is directly in front of Vixen", "Dasher is in an even
position"). Players share their facts to the shared screen, where they are
listed anonymously; nobody can alter a fact. The host arranges the reindeer on
the shared screen (the same drag workbench and slots as the carol) and submits;
a wrong lineup costs 30 seconds and every screen then shows how many reindeer
stood in the right spot (never which). The puzzle is generated fresh each game
and checked to have exactly one solution with every fact on the table.

The Mole cannot plant a false fact (one wrong fact would wreck the puzzle).
Their only move is to keep facts back, which leaves the puzzle under-determined
and makes the count feedback more valuable. The shared screen shows how many of
the dealt facts have been shared, so the table knows when something is being
held.

### 3. Sketch the Suspect (6 minutes)
Each phone holds one or two features of the culprit ("The suspect wears a
green scarf"). The host builds a composite sketch from what people call out,
then reveals a lineup of six suspects and picks one. A wrong pick costs 30 seconds.

Mole menu: the true feature plus two false ones that match other suspects in
the lineup.

### 4. Telephone (about a minute per player, plus two minutes)
A secret Christmas scene ("Santa stuck in a chimney") is passed down a secret
chain of players: draw it, describe the drawing, draw the description, and so
on, one step per player with a short per-step clock. The shared screen shows
only the final result; the host picks the original scene from six options.
A wrong pick costs 30 seconds. Then the whole chain is shown, with no names.

The Mole has no special menu here. On their turn they can draw or write
whatever they like, and the chain is anonymous.

## The tells
Like the TV show, every sabotage leaves a small trace that points at the Mole. Nothing points at a Mole who plays clean. Each player has a seat number (join order), shown next to their name everywhere, so the numeric tells can be read.

- **Carol:** sabotaged tiles are labelled with the letters of the Mole's first name, in order. Honest tiles never use those letters.
- **Reindeer:** the shared facts are listed in seat order, so each player's facts sit together as a block; nothing on screen says so. If the Mole holds facts back, their block is the short one. Share everything and there is no trace.
- **Suspect:** the Mole's false features all describe the lineup suspect whose number is the Mole's seat (that suspect differs from the culprit in every feature, and is never the culprit).
- **Telephone:** when the Mole describes, they are offered three ready-made decoys, each beginning with a word that starts with the Mole's initial. Drawing leaves no trace.

The game-over screen walks through every round: what the Mole did and what there was to notice.

## Design rules that keep the Mole alive

- Nothing on any shared or result screen says who held which piece.
- Honest players will sometimes be wrong too (misheard notes, bad drawing),
  so wrong information is never proof.
- The time-based split means stalling is a sabotage tool with no digital trace.
- Only the end-of-game reveal names the Mole.

## Env and content

No new environment variables. Content (carols, prompts, reindeer names,
suspect features) lives in `api/mole/_content.js` for now; a Google Sheet
source can be added later the same way Feud and Memory Match do it.
