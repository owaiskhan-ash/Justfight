# Feral Kings

A playable, single-file browser fighting game with procedural 3D fighters and the Temple of the Blood Moon arena.

## Run

```bash
npm install
npm run dev
```

`npm run build` creates the self-contained `dist/index.html`.

## Roster

| Fighter | Identity | Style |
| --- | --- | --- |
| Raja | Bengal tiger | Fast claw strings and aerial pressure |
| Magnus | Silverback gorilla | Armored power attacks and throws |
| Ren | Human ronin | Katana spacing, palm checks and precise cuts |

All three are available to either player in Arcade, Versus, Training and Spectate. Matching characters automatically use an alternate outfit on player two.

## Controls

Player one: WASD movement, U/I punches or sword actions, J/K kicks, O throw, L Rage Art at low health, Escape pause. Player two uses arrow keys and the numpad; full controls are available in the game. Touch controls appear on touch devices.

Ren's `S+D+I` launcher assumes he is facing right; forward is always relative to the opponent. Use `I,I` for his two-cut string. He trades health and recovery time for sword range.

## Development References

- `docs/ADDING_A_CHARACTER.md`: modelling, animation, weapon, material and integration guidelines.
- `docs/characters/ren.md`: Ren's original design, research, equipment and play guide.
- `docs/reference/`: concept art and exported procedural material maps.
- `docs/ARCHITECTURE.md`: renderer, simulation and character pipeline.
- `docs/TESTING.md`: verification commands, results and hardware-testing limits.
- `docs/FRAME_DATA.md`: generated frame data for all fighters.

Character previews: start the dev server and open `/viewer.html?c=ren&view=q&shells=0`, or `/viewer.html?gallery=ren&shells=0` for his move-pose gallery.