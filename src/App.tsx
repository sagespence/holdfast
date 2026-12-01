/**
 * App shell: side rail, status bar, the "simulated, not advice" notice, and
 * two screens picked by the URL hash (#/ and #/replay). Hash routing keeps the
 * build fully static, so it runs from any folder or sub-path.
 */
import { useEffect, useReducer, useState } from 'react';
import { ACCOUNT, RULES } from './lib/data';
import { clock, rFmt, signedUsd, usd } from './lib/format';
import { totals } from './lib/risk';
import { initialState, simReducer } from './lib/sim';
import { Operations } from './components/Operations';
import { Replay } from './components/Replay';

type Route = 'ops' | 'replay';

/** Read the current screen from location.hash. */
function routeFromHash(hash: string): Route {
  return hash.replace(/^#\/?/, '').startsWith('replay') ? 'replay' : 'ops';
}

/** True when the visitor's system asks for reduced motion. */
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export interface AppProps {
  /** Tests pass false to drive the clock by hand. */
  autoTick?: boolean;
}

export default function App({ autoTick = true }: AppProps) {
  const [route, setRoute] = useState<Route>(() => routeFromHash(window.location.hash));
  const [railOpen, setRailOpen] = useState(false);
  const [sim, dispatch] = useReducer(simReducer, undefined, () => initialState(!prefersReducedMotion()));

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash(window.location.hash));
      setRailOpen(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!autoTick || !sim.running) return;
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => window.clearInterval(id);
  }, [autoTick, sim.running]);

  const t = totals(sim.positions);
  const riskPct = (t.atRisk / ACCOUNT.balance) * 100;

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className="app">
        <aside className={'rail' + (railOpen ? ' open' : '')} id="rail">
          <div className="mark">
            <span className="mk" aria-hidden="true">HF</span>
            <span className="mkt">
              <b>Holdfast</b>
              <i>Operations dashboard</i>
            </span>
          </div>
          <nav className="nav" aria-label="Screens">
            <a className={'nv' + (route === 'ops' ? ' on' : '')} href="#/" aria-current={route === 'ops' ? 'page' : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13h4l2 5 4-12 2 7h4" /></svg>
              <span>Live operations</span>
            </a>
            <a className={'nv' + (route === 'replay' ? ' on' : '')} href="#/replay" aria-current={route === 'replay' ? 'page' : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5m0 14h16M8 15l3-4 3 3 4-7" /></svg>
              <span>Replay</span>
            </a>
          </nav>
          <div className="railfoot">
            <div className="engine" data-state={sim.held ? 'held' : 'running'}>
              <span className="edot" aria-hidden="true" />
              <span className="etxt">
                Engine <b data-testid="engine-state">{sim.held ? 'holding' : 'running'}</b>
              </span>
            </div>
            <div className="railsum">
              <span>Active rules</span>
              <b>{sim.held ? 0 : RULES.filter((r) => r.state === 'live').length}/{RULES.length}</b>
            </div>
            <button
              className="kill"
              type="button"
              aria-pressed={sim.held}
              onClick={() => dispatch({ type: 'toggleHold' })}
            >
              <span className="killtop">
                <span className="killtitle">{sim.held ? 'Entries stopped' : 'Stop new entries'}</span>
                <span className="switch" aria-hidden="true"><i /></span>
              </span>
              <span className="killsub">
                {sim.held ? 'Stops still working. Nothing was closed.' : 'Stops keep working. Nothing is closed.'}
              </span>
            </button>
            <div className="who">
              <span className="wname">{ACCOUNT.name}</span>
              <span className="wacct">
                {ACCOUNT.id} · {usd(ACCOUNT.balance)}
              </span>
            </div>
          </div>
        </aside>

        <div className="mainwrap">
          <header className="status">
            <button
              className="railtoggle"
              type="button"
              aria-expanded={railOpen}
              aria-controls="rail"
              aria-label="Menu"
              onClick={() => setRailOpen((o) => !o)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </button>
            <div className="sgroup">
              <span className={'sdot ' + (sim.running ? 'ok' : 'idle')} aria-hidden="true" />
              <span className="slab">Feed</span>
              <span className="sval" data-testid="feed-state">{sim.running ? 'simulated' : 'paused'}</span>
            </div>
            {route === 'replay' && (
            <>
            <div className="sgroup">
              <span className="slab">Open risk</span>
              <span className="sval num">{usd(t.atRisk)}</span>
              <span className="spct">{riskPct.toFixed(2)}% of account</span>
            </div>
            <div className="sgroup grow">
              <span className="slab">Open P&amp;L</span>
              <span className={'sval num ' + (t.pnl >= 0 ? 'up' : 'down')} data-testid="hdr-pnl">
                {signedUsd(t.pnl)}
              </span>
              <span className="spct">{rFmt(t.r)}</span>
            </div>
            </>
            )}
            {route === 'ops' && <div className="sgroup grow" aria-hidden="true" />}
            <button
              className="btn sm feedbtn"
              type="button"
              onClick={() => dispatch({ type: 'setRunning', running: !sim.running })}
            >
              {sim.running ? 'Pause feed' : 'Resume feed'}
            </button>
            <div className="sgroup clock">
              <span className="slab">Session</span>
              <span className="sval num" data-testid="clock">{clock(sim.secs)}</span>
            </div>
          </header>

          <div className="demobar" role="note">
            <details>
              <summary>
                <b>Simulated data, not advice.</b> Seeded browser feed with an invented account and trades.{' '}
                <span className="more">Details</span>
              </summary>
              <p>
                Holdfast, the operator and the account are invented. Prices are generated in your browser from a fixed
                seed, so every visit replays the same session. No order, broker or real account exists, and nothing on
                this page is a recommendation to trade.
              </p>
            </details>
          </div>

          <main id="main" className="main">
            {route === 'ops' ? (
              <Operations sim={sim} dispatch={dispatch} />
            ) : (
              <Replay />
            )}
          </main>
        </div>
      </div>
    </>
  );
}
