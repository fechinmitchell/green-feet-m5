import { Link, NavLink } from 'react-router-dom';
import { useEffect } from 'react';
import { useHub, useBatteryEstimates, useBatteryLogger, useStore } from '../hooks.js';
import { formatMinutes } from '../lib/battery.js';

export function Layout({ children }) {
  const hub = useHub();
  const est = useBatteryEstimates();
  useBatteryLogger();
  const { settings } = useStore();
  useEffect(() => hub.setKeepAwake(!settings.napBetween), [hub, settings.napBetween]);
  const low = hub.connected.filter((s) => s.battery != null && !s.charging && (s.battery < 15 || (est[s.side]?.minutes ?? 999) < 30));
  const dropped = hub.sticks.filter((s) => !s.connected && s.kind === 'real' && !s.asleep && !s.napping);
  const asleep = hub.sticks.filter((s) => !s.connected && s.kind === 'real' && s.asleep);
  return (
    <div className="app">
      <header className="top">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          Green Feet
        </Link>
        <div className="top-sticks" aria-label="Stick status">
          {['L', 'R'].map((side) => {
            const s = hub.bySide(side);
            return (
              <Link to={s ? '/battery' : '/connect'} key={side} className={`pill ${s ? 'on' : ''}`} aria-label={`${side === 'L' ? 'Left' : 'Right'} stick: ${s ? `${s.battery ?? '?'}% battery${s.charging ? ', charging' : ''}` : 'not connected'}`}>
                <b>{side}</b>
                {s ? <Battery pct={s.battery} charging={s.charging} /> : hub.known(side)?.napping ? <small>napping</small> : <small>off</small>}
              </Link>
            );
          })}
        </div>
      </header>
      {hub.demo && <div className="demo-banner">Demo mode · simulated sticks</div>}
      {asleep.map((s) => (
        <div key={s.id} className="info-banner">
          {s.side === 'L' ? 'Left' : s.side === 'R' ? 'Right' : s.id} stick is off. Hold A for 1 second to turn it on, and it reconnects by itself.
        </div>
      ))}
      {dropped.map((s) => (
        <Link to="/connect" key={s.id} className="alert-banner">
          {s.side === 'L' ? 'Left' : s.side === 'R' ? 'Right' : s.id} stick lost connection, reconnecting…
        </Link>
      ))}
      {low.map((s) => (
        <Link to="/battery" key={s.id} className="alert-banner">
          {s.side === 'L' ? 'Left' : 'Right'} stick battery low: {s.battery}%, about {formatMinutes(est[s.side]?.minutes)} left. Charge it with USB-C.
        </Link>
      ))}
      <main className="page">{children}</main>
      <nav className="tabs">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/putt">Putt</NavLink>
        <NavLink to="/progress">Progress</NavLink>
        <NavLink to="/settings">Settings</NavLink>
      </nav>
    </div>
  );
}

/** Small battery gauge: fill shows charge, colour warns when low. */
export function Battery({ pct, charging, big = false }) {
  const level = pct == null ? 'unknown' : charging ? 'charging' : pct < 15 ? 'low' : pct < 35 ? 'mid' : 'ok';
  const fill = pct == null ? 0 : Math.max(4, Math.min(100, pct));
  return (
    <span className={`battery ${level} ${big ? 'big' : ''}`}>
      <svg viewBox="0 0 26 14" aria-hidden="true">
        <rect x="1" y="1" width="21" height="12" rx="3" className="b-shell" />
        <rect x="23" y="4.5" width="2" height="5" rx="1" className="b-tip" />
        <rect x="3" y="3" width={(17 * fill) / 100} height="8" rx="1.5" className="b-fill" />
        {charging && <path d="M12.5 2.5 L8.5 7.6 H11.5 L10.5 11.5 L14.5 6.4 H11.5 Z" className="b-bolt" />}
      </svg>
      <small>{pct == null ? '–' : `${pct}%`}</small>
    </span>
  );
}

export function Chips({ options, value, onChange, label }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          role="radio"
          aria-checked={value === o.value}
          key={String(o.value)}
          className={`chip ${value === o.value ? 'on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Bubble level for one foot. cross/along in percent. */
export function Level({ label, data }) {
  const max = 5; // % at the edge of the circle
  const x = data?.cross != null ? Math.max(-1, Math.min(1, data.cross / max)) : 0;
  const y = data?.along != null ? Math.max(-1, Math.min(1, data.along / max)) : 0;
  const moving = (data?.motion ?? 1) > 0.025;
  return (
    <figure className="level">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" className="lv-ring" />
        <circle cx="50" cy="50" r="18" className="lv-mid" />
        <line x1="50" y1="6" x2="50" y2="94" className="lv-mid" />
        <line x1="6" y1="50" x2="94" y2="50" className="lv-mid" />
        {data?.cross != null && <circle cx={50 + x * 40} cy={50 - y * 40} r="9" className={`lv-bubble ${moving ? 'moving' : ''}`} />}
      </svg>
      <figcaption>
        <b>{label}</b>
        <span className="mono">{data?.cross != null ? `${fmt(data.cross)}% side · ${fmt(data.along)}% toe` : data ? 'not calibrated' : 'no stick'}</span>
      </figcaption>
    </figure>
  );
}

/**
 * The putter-length spot, seen from above: lay the putter from the ball toward
 * the hole centre, pick a spot to the high side of its far end, and roll the
 * ball over it. Sideways distances are exaggerated so they can be seen.
 */
export function PutterSpot({ cups, balls, highSide }) {
  const dir = highSide === 'left' ? -1 : 1;
  const ballX = 120, ballY = 214, holeY = 34, endY = 150;
  const top = cups > 0 ? dir * Math.min(96, 18 + 16 * cups) : 0;
  const spotX = ballX + (top * (ballY - endY)) / (ballY - holeY);
  return (
    <svg viewBox="0 0 240 236" className="spotdraw" role="img" aria-label={cups > 0 ? `Start ${cups} cups ${highSide} of the hole. Spot ${balls} balls ${highSide} of the putter end.` : 'Start at the centre of the hole'}>
      <line x1={ballX} y1={holeY} x2={ballX} y2={ballY} className="hole-c" />
      <circle cx={ballX} cy={holeY} r="9" className="hole" />
      <text x={ballX} y={holeY - 16} textAnchor="middle" className="cap-t">hole centre</text>
      <rect x={ballX - 3} y={endY} width="6" height={ballY - endY - 10} rx="3" className="putter" />
      <rect x={ballX - 9} y={endY - 2} width="18" height="7" rx="3" className="putter" />
      <text x={ballX - dir * 14} y={endY + 30} textAnchor={dir > 0 ? 'end' : 'start'} className="cap-t">your putter</text>
      {cups > 0 && (
        <>
          <line x1={ballX} y1={ballY} x2={ballX + top} y2={holeY} className="aim" />
          <circle cx={spotX} cy={endY} r="5" className="spot" />
          <text x={spotX + dir * 8} y={endY + 18} textAnchor={dir > 0 ? 'start' : 'end'} className="aim-t">spot</text>
          <text x={ballX + top * 0.78 - dir * 6} y={holeY + 40} textAnchor={dir > 0 ? 'end' : 'start'} className="aim-t">start line</text>
        </>
      )}
      <circle cx={ballX} cy={ballY} r="6" className="ball" />
      <text x={ballX} y={ballY + 18} textAnchor="middle" className="cap-t">ball</text>
    </svg>
  );
}

export function fmt(x) {
  return (Math.round(x * 10) / 10).toFixed(1);
}
