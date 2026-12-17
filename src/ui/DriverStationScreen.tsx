import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from './useDialog';
import { connectedPads, type StationAppearance, type PracticeStation } from '../station';

type Page =
  | 'main'
  | 'Settings'
  | 'Pair with Robot Controller'
  | 'Configure Robot'
  | 'Program & Manage'
  | 'Self Inspect'
  | 'About';
interface Props {
  station: PracticeStation | null;
  battery: number;
  mode: 'auto' | 'teleop';
  onMode?: (mode: 'auto' | 'teleop') => void;
  onInit?: (appearance: StationAppearance) => void;
  onPlay?: () => void;
  onRestart?: () => void;
  canInit?: boolean;
  program?: ReactNode;
  robotName?: string;
}
export function DriverStationScreen(props: Props) {
  const [open, setOpen] = useState(props.station?.displayOpen ?? false);
  const changeOpen = (value: boolean) => {
    setOpen(value);
    if (props.station) props.station.displayOpen = value;
  };
  return (
    <>
      <button type="button" onClick={() => changeOpen(true)}>
        Open Driver Station
      </button>
      {open && createPortal(<StationWindow {...props} onClose={() => changeOpen(false)} />, document.body)}
    </>
  );
}
function StationWindow({
  station: s,
  battery,
  mode,
  onMode,
  onInit,
  onPlay,
  onRestart,
  canInit,
  program,
  robotName = 'Symphony robot',
  onClose,
}: Props & { onClose: () => void }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  const [page, setPage] = useState<Page>('main');
  const [menu, setMenu] = useState(false);
  const [paired, setPaired] = useState(true);
  const [name, setName] = useState(s?.displaySettings.name ?? '12345-DS');
  const [scheme, setScheme] = useState(s?.displaySettings.scheme ?? 'Red');
  const [sound, setSound] = useState(s?.displaySettings.sound ?? true);
  useEffect(() => {
    if (s) s.displaySettings = { name, scheme, sound };
  }, [s, name, scheme, sound]);
  const [timer, setTimer] = useState(150);
  const [timerRunning, setTimerRunning] = useState(s?.state === 'running');
  useEffect(() => {
    if (s?.state === 'stopped') setTimerRunning(false);
  }, [s?.state]);
  const [opmode, setOpmode] = useState(false);
  const [fault, setFault] = useState(false);
  const [, refresh] = useState(0);
  useEffect(() => {
    const id = setInterval(() => refresh((v) => v + 1), 100);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(
      () =>
        setTimer((t) => {
          if (t <= 1) {
            setTimerRunning(false);
            return 0;
          }
          return t - 1;
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [timerRunning]);
  const active = s?.state === 'running';
  const connected = paired && s?.fault !== 'link';
  const pads = connectedPads();
  const title = page === 'main' ? 'FTC Driver Station' : page;
  const navigate = (next: Page) => {
    setMenu(false);
    setPage(next);
  };
  const reset = () => {
    s?.stop('Robot Controller restarted');
    onRestart?.();
    setTimerRunning(false);
    setTimer(150);
    setPage('main');
    setMenu(false);
  };
  const confirmTone = () => {
    if (!sound) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.03;
      osc.frequency.value = 660;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
      osc.onended = () => void ctx.close();
    } catch {
      /* Audio is optional. */
    }
  };
  const duration = mode === 'auto' ? 30 : 120;
  return (
    <div
      className="ftcd-backdrop"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          if (menu) setMenu(false);
          else if (page !== 'main') setPage('main');
          else onClose();
        }
      }}
    >
      <div
        ref={ref}
        className={'ftcd-window ' + (scheme === 'Blue' ? 'ftcd-blue' : scheme === 'Dark' ? 'ftcd-dark' : '')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ftcd-title"
        tabIndex={-1}
      >
        <div className="ftcd-caption">
          <span id="ftcd-title">{title} · Symphony simulation</span>
          <button onClick={onClose} aria-label="Close Driver Station">
            ✕
          </button>
        </div>
        {page === 'main' ? (
          <>
            <header className="ftcd-status">
              <span className="ftcd-emblem" aria-hidden="true">
                DS
              </span>
              <strong className={connected ? 'ftcd-connected' : 'ftcd-disconnected'}>
                {connected ? 'Robot Connected' : 'Robot Disconnected'}
              </strong>
              <span className="ftcd-network">
                Network: {connected ? name.replace(/-DS$/, '-RC') : 'None'}
                <br />
                Ping: {connected ? '0 ms · virtual link' : '—'}
              </span>
              <span className="ftcd-users">
                ▂▄▆█
                <br />
                {pads[0] ? '●' : '○'} User 1　{pads[1] ? '●' : '○'} User 2
              </span>
              <button
                className="ftcd-overflow"
                aria-label="Driver Station menu"
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                ⋮
              </button>
            </header>
            {menu && (
              <nav className="ftcd-menu" aria-label="Driver Station">
                {(
                  [
                    'Settings',
                    'Restart Robot',
                    'Configure Robot',
                    'Program & Manage',
                    'Self Inspect',
                    'About',
                    'Exit',
                  ] as const
                ).map((item) => (
                  <button
                    key={item}
                    onClick={() =>
                      item === 'Exit' ? onClose() : item === 'Restart Robot' ? reset() : navigate(item)
                    }
                  >
                    {item}
                  </button>
                ))}
              </nav>
            )}
            <div className="ftcd-body">
              <div className="ftcd-controls">
                <div className="ftcd-tiles">
                  <button
                    className="ftcd-timer"
                    onClick={() => setTimerRunning(!timerRunning)}
                    aria-label="Toggle practice timer"
                  >
                    <span>Practice Timer</span>
                    <strong>
                      {Math.floor(timer / 60)}:{String(timer % 60).padStart(2, '0')}{' '}
                      {timerRunning ? 'Ⅱ' : '▷'}
                    </strong>
                  </button>
                  <button onClick={() => navigate('Configure Robot')}>
                    ♧<br />
                    {robotName}
                  </button>
                </div>
                <div className="ftcd-opmodes">
                  <button
                    disabled={!!s}
                    onClick={() => {
                      onMode?.('auto');
                      setOpmode(true);
                    }}
                    aria-label="Select autonomous OpMode"
                  >
                    ▼
                  </button>
                  <button disabled={!!s} onClick={() => setOpmode(!opmode)}>
                    {s ? (mode === 'auto' ? 'Timed Autonomous' : 'Manual TeleOp') : 'Select OpMode'}
                    <br />
                    <small>← Autonomous | TeleOp →</small>
                  </button>
                  <button
                    disabled={!!s}
                    onClick={() => {
                      onMode?.('teleop');
                      setOpmode(true);
                    }}
                    aria-label="Select TeleOp OpMode"
                  >
                    ▼
                  </button>
                </div>
                {opmode && (
                  <div className="ftcd-oplist">
                    <button
                      disabled={!!s}
                      onClick={() => {
                        onMode?.('auto');
                        setOpmode(false);
                      }}
                    >
                      Timed Autonomous · 30 s
                    </button>
                    <button
                      disabled={!!s}
                      onClick={() => {
                        onMode?.('teleop');
                        setOpmode(false);
                      }}
                    >
                      Manual TeleOp · regulation match
                    </button>
                  </div>
                )}
                <div className="ftcd-enable">
                  <button
                    className={'ftcd-round ' + (active ? 'ftcd-round-stop' : '')}
                    disabled={!connected || (!s && !canInit) || s?.state === 'stopped'}
                    onClick={() => {
                      confirmTone();
                      if (active) {
                        s?.stop();
                        setTimerRunning(false);
                      } else if (s) {
                        onPlay?.();
                        setTimerRunning(true);
                      } else onInit?.({ name, scheme, sound });
                    }}
                  >
                    {active
                      ? '■ STOP'
                      : s?.state === 'ready'
                        ? '▶ PLAY'
                        : s?.state === 'stopped'
                          ? 'STOPPED'
                          : 'INIT'}
                  </button>
                  <span>
                    {mode === 'auto' ? 'Autonomous' : 'TeleOp'} selected · {duration}s
                  </span>
                  {s?.state === 'stopped' && <button onClick={reset}>Restart Robot</button>}
                </div>
              </div>
              <div className="ftcd-output">
                <div className="ftcd-power">
                  <span>
                    DS: virtual
                    <br />▣
                  </span>
                  <strong>
                    {(s?.volts ?? battery).toFixed(2)} V<br />
                    <small>▰ Robot battery · estimated</small>
                  </strong>
                </div>
                <div className="ftcd-telemetry" aria-live="off">
                  <p>
                    Status:{' '}
                    {!connected
                      ? 'Waiting for Robot Controller'
                      : s?.state === 'running'
                        ? 'Robot is running'
                        : s?.state === 'ready'
                          ? 'Robot is initialized'
                          : 'Robot is stopped'}
                  </p>
                  {s?.stopReason && <p className="ftcd-warning">{s.stopReason}</p>}
                  <dl>
                    <dt>OpMode</dt>
                    <dd>{mode === 'auto' ? 'Timed Autonomous' : 'Manual TeleOp'}</dd>
                    <dt>Heading</dt>
                    <dd>{s?.fault === 'imu' ? 'Sensor offline' : (s?.heading ?? 0).toFixed(1) + '°'}</dd>
                    <dt>Speed</dt>
                    <dd>{(s?.speed ?? 0).toFixed(1)} in/s</dd>
                    <dt>Current</dt>
                    <dd>{(s?.amps ?? 0).toFixed(1)} A est.</dd>
                    <dt>Left / right encoder</dt>
                    <dd>
                      {s?.leftTicks ?? 0} / {s?.rightTicks ?? 0}
                    </dd>
                    <dt>Distance</dt>
                    <dd>{(s?.distance ?? 0).toFixed(1)} in</dd>
                  </dl>
                  {!pads.length && <p>Keyboard / touch active. Connect gamepads before INIT.</p>}
                  <button onClick={() => setFault(!fault)}>Simulation faults</button>
                  {fault && (
                    <label>
                      Inject fault{' '}
                      <select
                        value={s?.fault ?? 'none'}
                        disabled={!s || s.state === 'stopped'}
                        onChange={(e) => {
                          if (s) s.fault = e.target.value as PracticeStation['fault'];
                        }}
                      >
                        {['none', 'drive', 'intake', 'imu', 'link'].map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="ftcd-page">
            <button className="ftcd-back" onClick={() => setPage('main')}>
              ← Driver Station
            </button>
            <h2>{page.toUpperCase()}</h2>
            {page === 'Settings' && (
              <>
                <button
                  className="ftcd-setting"
                  disabled={active}
                  onClick={() => navigate('Pair with Robot Controller')}
                >
                  Pair with Robot Controller
                  <small>Change the virtual robot controller this station is paired with</small>
                </button>
                <label className="ftcd-setting">
                  Pairing Method
                  <select disabled={active}>
                    <option>Virtual Control Hub</option>
                  </select>
                  <small>Android Wi-Fi pairing is represented by the simulated link.</small>
                </label>
                <label className="ftcd-setting">
                  Driver Station Name
                  <input
                    value={name}
                    disabled={active}
                    onChange={(e) => setName(e.target.value.slice(0, 32))}
                  />
                </label>
                <label className="ftcd-setting">
                  Driver Station Color Scheme
                  <select
                    aria-label="Driver Station Color Scheme"
                    value={scheme}
                    onChange={(e) => setScheme(e.target.value)}
                  >
                    {['Red', 'Blue', 'Dark'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label className="ftcd-setting">
                  Driver Station Layout
                  <select>
                    <option>Landscape</option>
                  </select>
                </label>
                <label className="ftcd-setting">
                  <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Sound
                  feedback<small>Station control confirmation tone</small>
                </label>
              </>
            )}
            {page === 'Pair with Robot Controller' && (
              <>
                <p>Available virtual Robot Controllers</p>
                <button
                  className="ftcd-setting"
                  disabled={active}
                  onClick={() => {
                    setPaired(true);
                    navigate('main');
                  }}
                >
                  ◉ {name.replace(/-DS$/, '-RC')}
                  <small>Virtual Control Hub · {robotName}</small>
                </button>
                <button
                  className="ftcd-setting"
                  disabled={active}
                  onClick={() => {
                    setPaired(false);
                    s?.stop('Robot Controller unpaired');
                    navigate('main');
                  }}
                >
                  None<small>Disconnect virtual Robot Controller</small>
                </button>
              </>
            )}
            {page === 'Configure Robot' && (
              <>
                <p>Active configuration · {robotName}</p>
                <div className="ftcd-setting">
                  Control Hub Portal
                  <small>Virtual drivetrain and mechanisms from the selected Garage build</small>
                </div>
                <div className="ftcd-setting">
                  Motors & encoders<small>Left / right virtual tracking pods · 8192 ticks/rev</small>
                </div>
                <div className="ftcd-setting">
                  IMU<small>{s?.fault === 'imu' ? 'Disconnected' : 'Connected'} · virtual heading</small>
                </div>
                <p>Edit the robot and physical mechanism configuration in Garage before starting practice.</p>
              </>
            )}
            {page === 'Program & Manage' && (
              <div className="ftcd-program">
                <p>Robot Controller programs · edit before INIT</p>
                {program ?? (
                  <p>Programs are locked during a match. Restart practice to edit your timed routine.</p>
                )}
              </div>
            )}
            {page === 'Self Inspect' && (
              <>
                <p>Simulation checks · physical competition inspection is not evaluated</p>
                {[
                  ['Robot Controller connection', connected],
                  ['OpMode initialized', !!s],
                  ['Robot battery ≥ 12 V', (s?.volts ?? battery) >= 12],
                  ['Gamepad 1 connected', !!pads[0]],
                  ['Gamepad 2 connected', !!pads[1]],
                  ['No injected faults', !s || s.fault === 'none'],
                ].map(([label, ok]) => (
                  <div className="ftcd-setting" key={String(label)}>
                    {ok ? '✓' : '⚠'} {label}
                    <small>{ok ? 'Pass' : 'Check required'}</small>
                  </div>
                ))}
              </>
            )}
            {page === 'About' && (
              <>
                <h3>Symphony Driver Station</h3>
                <p>A functional simulation of the FTC Android Driver Station interface.</p>
                <p>
                  Virtual Robot Controller · 60 Hz simulation
                  <br />
                  Web gamepad support · local practice
                  <br />
                  No Android device connection
                </p>
                <p>
                  Layout based on FIRST’s published Driver Station reference screens. Menus vary by SDK
                  version.
                </p>
                <a href="https://ftc-docs.firstinspires.org/" target="_blank" rel="noreferrer">
                  FTC documentation ↗
                </a>
              </>
            )}
          </div>
        )}
        <footer className="ftcd-android">
          <button aria-label="Android back" onClick={() => (page === 'main' ? onClose() : setPage('main'))}>
            ◀
          </button>
          <button aria-label="Driver Station home" onClick={() => setPage('main')}>
            ●
          </button>
          <button
            aria-label="Open app menu"
            onClick={() => {
              setPage('main');
              setMenu(true);
            }}
          >
            ■
          </button>
          <span>SIMULATED ANDROID</span>
        </footer>
      </div>
    </div>
  );
}
