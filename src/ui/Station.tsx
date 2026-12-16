import { saveBlob } from './saveBlob';
import type { ScoreHistory } from '../scoreHistory';
import { useState } from 'react';
import type { GameController } from '../game';
import { ACTIONS, validRoutine, connectedPads, PracticeStation, type Step, type Fault } from '../station';

export function SetupStation({ game }: { game: GameController }) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [battery, setBattery] = useState(12.8);
  const pads = connectedPads()
    .slice(0, 2)
    .map((p) => p.index);
  const station = game.station;
  const total = steps.reduce((sum, s) => sum + s.seconds, 0);
  return (
    <details
      className="sym-setup"
      onToggle={(e) => {
        game.editingStation = e.currentTarget.open;
        if (!game.editingStation) game.station = null;
      }}
    >
      <summary>Driver Station · practice</summary>
      <p>Robot-centric · manual mechanisms · replaces imported AUTO</p>
      <p>
        {pads.length ? 'Driver pad ' + (pads[0] + 1) : 'Keyboard / touch'} ·{' '}
        {pads.length === 2 ? 'Operator pad ' + (pads[1] + 1) : 'Single operator'}
      </p>
      <fieldset disabled={!!station || loading}>
        <label>
          Battery{' '}
          <select value={battery} onChange={(e) => setBattery(Number(e.target.value))}>
            <option value={12.8}>Fresh · 12.8 V</option>
            <option value={10.8}>Low · 10.8 V</option>
          </select>
        </label>
        <p>AUTO · {total.toFixed(1)} / 30 s · idle after sequence</p>
        {steps.map((s, i) => (
          <div key={i}>
            <select
              aria-label={'Action ' + (i + 1)}
              value={s.action}
              onChange={(e) =>
                setSteps(
                  steps.map((a, j) => (j === i ? { ...a, action: e.target.value as Step['action'] } : a)),
                )
              }
            >
              {ACTIONS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <input
              aria-label={'Seconds ' + (i + 1)}
              type="number"
              min=".1"
              step=".1"
              max="30"
              value={s.seconds || ''}
              onChange={(e) =>
                setSteps(steps.map((a, j) => (j === i ? { ...a, seconds: Number(e.target.value) } : a)))
              }
            />{' '}
            s<button onClick={() => setSteps(steps.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button
          disabled={steps.length >= 12}
          onClick={() => setSteps([...steps, { action: 'forward', seconds: 1 }])}
        >
          + Action
        </button>
        <button
          disabled={!validRoutine(steps)}
          onClick={() => download('auto', [JSON.stringify({ version: 1, steps })], 'json')}
        >
          Save AUTO
        </button>
        <label>
          Load AUTO{' '}
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setLoading(true);
              try {
                if (file.size > 16384) throw Error();
                const data = JSON.parse(await file.text());
                if (data?.version !== 1 || !validRoutine(data.steps)) throw Error();
                setSteps(data.steps.map(({ action, seconds }: Step) => ({ action, seconds })));
                setError('');
              } catch {
                setError('Choose a valid Symphony AUTO file under 16 KB.');
              } finally {
                setLoading(false);
              }
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {!validRoutine(steps) && <p role="alert">Use 0.1 s increments and at most 30 s total.</p>}
      </fieldset>
      {station ? (
        <>
          <button
            onClick={() => {
              game.station = null;
            }}
          >
            Reset
          </button>
          <button disabled={station.state !== 'ready'} onClick={() => game.startMatch()}>
            PLAY
          </button>
        </>
      ) : (
        <button
          disabled={loading || !validRoutine(steps)}
          onClick={() => {
            game.station = new PracticeStation(steps, battery, pads);
          }}
        >
          INIT
        </button>
      )}
      {station && <strong> {station.state.toUpperCase()}</strong>}
    </details>
  );
}

export function LiveStation({ station: s }: { station: PracticeStation }) {
  return (
    <aside className="sym-live">
      <strong>
        {s.state.toUpperCase()} · {s.volts.toFixed(1)} V / {s.amps.toFixed(1)} A est.
      </strong>
      {s.state === 'running' ? (
        <button className="sym-stop" onClick={() => s.stop()}>
          STOP
        </button>
      ) : (
        <span>Restart to rearm</span>
      )}
      <details>
        <summary>Telemetry & faults</summary>
        <p>
          IMU {s.fault === 'imu' ? 'offline' : s.heading.toFixed(1) + '°'} · {s.speed.toFixed(1)} in/s
        </p>
        <p>
          Left / right wheels · {s.leftTicks} / {s.rightTicks} ticks
        </p>
        <p>
          Travel {s.distance.toFixed(1)} in · {s.history.changes.length} score changes
        </p>
        <label>
          Fault{' '}
          <select
            disabled={s.state === 'stopped'}
            value={s.fault}
            onChange={(e) => {
              s.fault = e.target.value as Fault;
            }}
          >
            {['none', 'drive', 'intake', 'imu', 'link'].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
      </details>
    </aside>
  );
}

function download(name: string, rows: string[], ext: 'json' | 'csv' = 'csv') {
  const type = ext === 'json' ? 'application/json' : 'text/csv';
  saveBlob(new Blob([rows.join('\n')], { type }), name + '.' + ext);
}

export function StationReport({
  station: s,
  history,
}: {
  station?: PracticeStation | null;
  history: ScoreHistory;
}) {
  return (
    <span className="sym-report" onClick={(e) => e.stopPropagation()}>
      <details>
        <summary>Scoring log</summary>
        <span className="sym-log">
          <strong>Match ticks · 60 per second</strong>
          {!history.changes.length && <span>No score changes</span>}
          {history.changes.map((e) => (
            <span key={e.tick + e.alliance}>
              {e.tick} · {e.phase} · {e.alliance} {e.delta > 0 ? '+' : ''}
              {e.delta} → {e.total} · {e.categories}
            </span>
          ))}
        </span>
      </details>
      {s && <button onClick={() => download('telemetry', s.samples)}>Telemetry CSV</button>}
      <button onClick={() => download('scores', history.rows())}>Scores CSV</button>
    </span>
  );
}
