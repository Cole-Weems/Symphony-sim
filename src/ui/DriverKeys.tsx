import { useState } from 'react';
import type { HudSnapshot } from '../game';
import { keyLabel, type ControlBindings, type KeyAction } from '../input/bindings';
import type { Keyboard } from '../input/keyboard';
import { ACTION_LABELS, allGamesPanels } from './controlsLayout';
import './driverKeys.css';

interface Props {
  hud: HudSnapshot;
  bindings: ControlBindings;
  keyboard?: Keyboard;
  online: boolean;
  restart: boolean;
}

export function DriverKeys({ hud, bindings, keyboard, online, restart }: Props) {
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
  const tank = hud.driveLayout !== 'strafe';
  const split = hud.driveLayout === 'split';
  const labels: Partial<Record<KeyAction, string>> = {
    driveUp: split ? 'Left forward' : 'Forward',
    driveDown: split ? 'Left back' : 'Back',
    tankRightUp: 'Right forward', tankRightDown: 'Right back',
    driveMode: 'Swap wheels', park: hud.parked ? 'Precision on' : 'Precision drive',
    bbNectar: 'Enter NECTAR', catalyst: 'Pick up / place',
    restart: hud.rematch ? 'Vote rematch' : online ? 'New run' : 'Reset',
  };

  function row(action: KeyAction) {
    if (action === 'driveMode' && !hud.butterflyMode) return null;
    if (action === 'flipFront' && (hud.fieldCentric || split)) return null;
    if (tank && (action === 'driveLeft' || action === 'driveRight')) return null;
    if (split && (action === 'rotateCW' || action === 'rotateCCW')) return null;
    if (!split && (action === 'tankRightUp' || action === 'tankRightDown')) return null;
    if (action === 'start' && (online || hud.phase !== 'pre')) return null;
    if (action === 'restart' && !restart) return null;
    const keys = [...bindings.keys[action]];
    if (!split && action === 'driveUp') keys.push(...bindings.keys.tankRightUp);
    if (!split && action === 'driveDown') keys.push(...bindings.keys.tankRightDown);
    if (hud.driveLayout === 'arcade' && action === 'rotateCCW') keys.push(...bindings.keys.driveLeft);
    if (hud.driveLayout === 'arcade' && action === 'rotateCW') keys.push(...bindings.keys.driveRight);
    return (
      <div className="driver-row" key={action}>
        <span>{labels[action] ?? ACTION_LABELS[action]}</span>
        <span>{keys.length ? keys.map(key => (
          <kbd key={key} className={keyboard?.held(key) ? 'held' : ''}>{keyLabel(key)}</kbd>
        )) : 'Unbound'}</span>
      </div>
    );
  }

  return (
    <aside className="driver-keys" aria-label="Keyboard controls">
      <button
        className="game-btn"
        aria-expanded={open}
        onMouseDown={event => event.preventDefault()}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
        }}
        onClick={event => {
          setOpen(!open);
          event.currentTarget.blur();
        }}
      >
        {open ? 'CONTROLS  ›' : '‹  KEYS'}
      </button>
      {open && <div className="driver-list">
        {allGamesPanels(hud.game).map(panel => (
          <section key={panel.id}>
            <h3>{panel.id === 'season' ? 'Game actions' : panel.id === 'view' ? 'Camera' : panel.title}</h3>
            {panel.keys.map(row)}
            {panel.id === 'match' && <div className="driver-row">Menu<kbd>ESC</kbd></div>}
          </section>
        ))}
      </div>}
    </aside>
  );
}
