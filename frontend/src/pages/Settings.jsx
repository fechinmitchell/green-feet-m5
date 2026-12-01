import { Link } from 'react-router-dom';
import { useStore } from '../hooks.js';
import { store } from '../lib/store.js';
import { SPEEDS } from '../lib/slope.js';
import { Chips } from '../components/ui.jsx';

export default function Settings() {
  const { settings } = useStore();
  return (
    <div className="stack">
      <h1>Today’s greens</h1>

      <div className="card">
        <b>Green speed</b>
        <Chips
          label="Green speed"
          value={settings.speed}
          onChange={(speed) => store.setSettings({ speed })}
          options={Object.entries(SPEEDS).map(([value, s]) => ({ value, label: `${s.label} ${s.stimp}` }))}
        />
        <small className="hint">Faster greens break more, so the start line moves further to the high side. Numbers are the stimpmeter reading. Most club greens are around 9–10.</small>
      </div>

      <div className="card">
        <b>Mode</b>
        <Chips
          label="Mode"
          value={settings.mode}
          onChange={(mode) => store.setSettings({ mode })}
          options={[
            { value: 'learn', label: 'Guess first' },
            { value: 'read', label: 'Just read' },
          ]}
        />
        <small className="hint">Guess first asks you to name the tilt before the sticks show it, so your feet get trained.</small>
      </div>

      <label className="toggle" htmlFor="nap">
        <input id="nap" type="checkbox" checked={settings.napBetween} onChange={(e) => store.setSettings({ napBetween: e.target.checked })} />
        <span>
          <b>Let sticks nap between putts</b>
          <small>Saves a lot of battery. The sticks wake by themselves when you start a putt (up to 15 s), or press A. Switch off to keep them connected all the time (about 2 hours of battery).</small>
        </span>
      </label>

      <details className="card">
        <summary>
          <b>Fine-tuning</b>
        </summary>
        <label htmlFor="bs" className="row-between">
          <span>Break scale</span>
          <b>{settings.breakScale.toFixed(2)}×</b>
        </label>
        <input id="bs" type="range" min="0.6" max="1.6" step="0.05" value={settings.breakScale} onChange={(e) => store.setSettings({ breakScale: Number(e.target.value) })} />
        <small className="hint">If you always miss low, nudge this up. If you always miss high, nudge it down.</small>
        <label htmlFor="pl" className="row-between">
          <span>Putter length</span>
          <b>{Math.round(settings.putterM / 0.0254)} in</b>
        </label>
        <input id="pl" type="range" min="30" max="38" step="1" value={Math.round(settings.putterM / 0.0254)} onChange={(e) => store.setSettings({ putterM: Number(e.target.value) * 0.0254 })} />
        <small className="hint">Used for the putter-length spot. Most putters are 33 to 35 inches.</small>
        <label htmlFor="hw" className="row-between">
          <span>Hole-end weight (two readings)</span>
          <b>{Math.round(settings.holeWeight * 100)}%</b>
        </label>
        <input id="hw" type="range" min="0.5" max="0.85" step="0.05" value={settings.holeWeight} onChange={(e) => store.setSettings({ holeWeight: Number(e.target.value) })} />
      </details>

      <Link to="/battery" className="btn">
        Battery monitor
      </Link>
      <Link to="/calibrate" className="btn">
        Calibrate sticks
      </Link>
      <Link to="/admin" className="btn ghost">
        Admin: update sticks &amp; data
      </Link>
    </div>
  );
}
