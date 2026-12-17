# Symphony Sim

An independent, noncommercial fork of [DSIM](https://github.com/genius0412/dsim).

A 2D/3D driver-practice simulator for FIRST Tech Challenge. Vite + React +
TypeScript on Canvas 2D, with a Rapier3D + Three.js path for games that use it.

Three games ("seasons") are playable:

- **DECODE presented by RTX** (FTC 2025–26) — full solo match + free drive,
  scoring per manual, motif randomization, physical basin/rail/gate classifier.
- **Chain Reaction** (2026 Unofficial-FTC CAD-competition game) — 300-particle
  bespoke physics, three shooter archetypes, catalysts and hooks, ring-stand
  ascend/descend.
- **BIOBUZZ presented by RTX** (FTC 2026–27) — full match, scored and ranked,
  playable in 2D or 3D physics + view.

## Build a robot

Open **Garage → Robot** in any season. Start with Scout for a gentle mecanum drive,
Anchor for contact, Relay for speed, Pivot for tight turns, Switchback for two drive
modes, or Courier for a wider frame. Each season has its own equipment. BIOBUZZ
also offers four StarterBots.

1. Pick **Drive** to see the five wheel layouts. Start with Control, Balanced or
   Sprint, then fine-tune wheel RPM. Butterfly has a separate traction gearing.
2. Choose **Mechanisms** to change how the robot collects and scores. Use **Frame**
   to size it around those parts. The footprint drawing shows the bare chassis.
3. Use **Compare** to pin a build, try changes, and compare simulated performance.
   The reference and the last 40 edits are kept while the robot editor is open.
4. Choose **Finish** for identity and appearance. **Assists** controls driver aids.
   Changes apply immediately. **Save this robot** keeps a separate copy in one of
   three slots per season. Park speed and tank stick layout are driver settings.

## Practice with the simulated Driver Station

Select a season, configure your robot in **Garage**, then choose **Play → Solo practice**.
Open **Driver Station · practice** before starting. Leave it closed for classic controls.
This training feature is local. It does not connect to physical FTC hardware.

1. Connect gamepads before pressing INIT. The first connected pad drives. With two pads,
   the second controls mechanisms using the configured bindings. Keyboard controls also work.
2. Choose a battery and add up to 12 timed actions totaling at most 30 seconds.
   Your valid routine and battery choice are remembered per season on this device.
   Save or load the sequence as versioned JSON. With no actions the robot waits through AUTO.
3. Open Driver Station for the landscape Android-style display and overflow menu.
   Press INIT, then PLAY. This run uses robot-centric manual mechanisms, disables automatic
   assists and replaces any imported DECODE path. Release all controls before TeleOp.
4. Open Telemetry & faults for the IMU, virtual tracking wheels, distance and practice faults.
   Loss of window focus, a connected pad or the simulated link latches STOP. Reset for a new run.
5. At match end, inspect the scoring log or download the score history and telemetry CSV.
   The replay records effective commands. It does not reproduce station diagnostics.

### BIOBUZZ StarterBots

Choose BIOBUZZ → Garage → Robot → StarterBots. The four cards apply the hardware
while keeping your own robot and team name. The same builds run in 2D and 3D.

| Build | Drive | Practice behavior |
| --- | --- | --- |
| goBILDA StarterBot | 96 mm, 312 RPM | Gecko flywheel feeds one piece every 0.35 s |
| REV DUO StarterBot | 90 mm, 318 RPM | Servo gate meters one piece every 0.48 s |
| AndyMark Robits | 4 in, 19.2:1 | Catapult rewinds for 0.85 s between shots |
| Studica Trainer | 100 mm, 50.9:1 | Collect from the floor with a fixed low gear and no launcher |

The first three turn the chassis to aim. Hold fire within 36 inches of the target
from the launch edge. The training base starts with its four pieces on the tiles.
Select a launcher in Build to convert it to a scoring robot.

**Model limits.** These independent kit simulations use the guide notes in commit
`d279948c`. The RPM dial is normalized for wheel diameter. Dimensions, mechanism timing,
mass, battery, current and encoder readings are estimates. The flywheels and catapult
share a ballistic solver. All kits use the simulator's tank and sweeper models.
The REV poker and manual Robits hood adjustment are omitted. Studica represents
the pre-kickoff training guide. No manufacturer has verified the simulations.

The visual station includes Settings, Restart Robot, Configure Robot, Program & Manage,
Self Inspect, About and Exit. Settings offers virtual pairing, a station name and color schemes.
The configuration page shows the virtual Garage build. Physical port editing, Wi-Fi discovery,
Android system settings and unrestricted FTC Java execution are outside this simulator.
The layout follows FIRST's published landscape Driver Station screenshots, which vary by SDK version.

## Independent deployment

Solo play requires no account or service configuration. Configure your own game server
and authentication URLs explicitly for web and Electron. Set `VITE_SITE_URL` to your
HTTPS application origin for desktop account callbacks. The desktop shell loads the
bundled client. Before publishing, replace the upstream deployment examples, legal
operator information, sitemap and external community links for your installation.

## Features

- **Solo practice** against AI opponents (where the game has them), plus free
  drive with no opponent.
- **Online multiplayer** through an authoritative game server (Node + `ws` on
  Fly), so all players share one authoritative simulation rather than syncing
  peer state.
- **Accounts**: Glicko-2 ranked play, leaderboards, and personal-best/world-record
  tracking, kept separately per game.
- **Replays**, recorded from real matches and exportable as video.
- **LAN / self-hosting**: a tab on your own network can host a room without the
  public game server.
- **In-app tutorial** for learning the controls and objective of a game.
- **Desktop build** (Electron) for Windows/macOS/Linux, downloadable from the
  site or built from source.

## Quick start for drivers

In **Play → Solo practice**, press **Enter** to start a full match or choose
**Skip Autonomous** for two minutes of driver control. **Skip Auto** also works
during autonomous and the transition. Skipping keeps the current field and
disables replay saving for that run. Press **R** to reset and **Esc** for the menu.

On desktop, the **Controls** panel shows your current bindings and highlights
held keys. Click **Keys** to reopen it. With the default bindings, use **W/S**
to move, **A/D** to strafe, and **Q/E** to turn. The arrow keys also move and
turn. In arcade tank mode **A/D** steer. Traditional tank uses **W/S** for
the left track and **↑/↓** for the right. Press **P** for precision driving.

## Run it

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm run test:workshop # model validation, dimensions, drive metrics and replay
npm run test:station # AUTO, controls, score changes, replay and faults
npm test           # headless sim verification
npm run build      # tsc (strict) + vite build
npm run server     # the authoritative game server, locally
```

Deployment: the client is a static Vite build, deployed to Vercel with zero
configuration; the game server runs on Fly. See `docs/deploy.md` and
`docs/area/netcode.md` for the actual deploy protocol — it has rules that are
expensive to get wrong.

## Desktop app (Electron)

```bash
npm run electron   # run the desktop shell against the current build
npm run dist       # package a Windows installer into release/
```

## Contributing

Contributions are welcome — read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first.
All contributors must agree to the [Contributor License Agreement](./CLA.md).

The engineering rules live in [`CLAUDE.md`](./CLAUDE.md) (what is true
everywhere) and `docs/area/` (the guide for whatever you're about to touch) —
read the one for your area before your first edit there.

## License

Source-available under the [PolyForm Noncommercial License 1.0.0](./LICENSE):
you may use, study, modify, and share it for **noncommercial** purposes.
Commercial use requires a separate license from the copyright holder. This is
*not* an OSI open-source license.

This project is an independent, fan-made simulator, not affiliated with,
authorized by, endorsed by, or sponsored by FIRST, FIRST Tech Challenge, or
RTX Corporation. "FIRST", "FTC", "DECODE", "DECODE presented by RTX", and
"RTX" are trademarks and/or copyrighted works of their respective owners,
referenced here only to describe, factually, the real-world games this
simulator practices for. See [`NOTICE`](./NOTICE) for the full disclaimer and
third-party software credits.
