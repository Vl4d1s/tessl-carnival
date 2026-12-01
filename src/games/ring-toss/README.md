# Ring Toss

Land rings on the necks of the bottles at the back of the booth.

## How to play

- Move the mouse to aim, and click to throw a ring. The small circle shows where
  the ring will land.
- Your hand is shaky: the aim sways a little around the mouse, so time your throw.
- You throw one ring at a time. Wait for it to land before throwing the next.
- You have 10 rings. The round ends when the last ring has landed.
- Click again on the game over screen to play another round.

## Scoring

A ring scores when it lands within 12 px of a bottle's neck. Bottles further
back score more:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

Every ring that lands on a neck scores, even on a bottle that already has one.
A ring that misses scores nothing. Your final score is saved to the carnival's
score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `bottleAt`,
  `sway`) and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
