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

- Every task is worth 100 points and has a time limit.
- Solve it fast and most of the 100 goes to the **Team pot**. Solve it slowly
  and most of it goes to the **Mole pot**. The split is linear: finishing at
  exactly half time is 50/50, so under half time the team is winning that task.
- Fail the task (two wrong answers, or the clock runs out) and all 100 go to
  the Mole.
- Both pots are on the shared screen all game.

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

### 1. Name That Carol (6 minutes)
The melody of a well-known carol is cut into single notes. Each player gets
several notes spread through the song, each with its position number. Players
can listen to their own notes privately and then submit them. Submissions are
anonymous: the server stores the note by position only, never by player.
When all notes are in, anyone can play the assembled melody from the shared
screen. The host types the song title (fuzzy matched). Two tries.

Mole menu for each note: the true note, a note one step off, a note three
steps off, a note a fifth off, and a fart. Subtle or obvious, their call.

### 2. Reindeer Lineup (8 minutes)
Nine reindeer stand in a secret order. Each player's phone holds true facts
about the order ("Comet is directly in front of Vixen", "Dasher is in an even
position"). Facts are read aloud; nothing is submitted. The host arranges the
reindeer on the shared screen and submits. Two tries. The puzzle is generated
fresh each game and checked to have exactly one solution.

Mole menu for each fact: the true fact plus two false ones that fit the same
sentence shape. Reading a false one out loud is the only way to sabotage, and
if the group later catches a contradiction, suspicion falls on whoever read it.

### 3. Sketch the Suspect (6 minutes)
Each phone holds one or two features of the culprit ("The suspect wears a
green scarf"). The host builds a composite sketch from what people call out,
then reveals a lineup of six suspects and picks one. Two tries.

Mole menu: the true feature plus two false ones that match other suspects in
the lineup.

### 4. Telephone (about a minute per player, plus two minutes)
A secret Christmas scene ("Santa stuck in a chimney") is passed down a secret
chain of players: draw it, describe the drawing, draw the description, and so
on, one step per player with a short per-step clock. The shared screen shows
only the final result; the host picks the original scene from six options.
Two tries. Then the whole chain is shown, with no names.

The Mole has no special menu here. On their turn they can draw or write
whatever they like, and the chain is anonymous.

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
