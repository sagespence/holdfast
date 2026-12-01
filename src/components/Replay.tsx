/**
 * Replay screen: re-runs the recorded set under the visitor's choice of
 * markets, year and profit-target cap, then draws the running total with
 * every drawdown shaded and lists the trades behind it.
 */
import { useMemo, useState } from 'react';
import { MARKETS } from '../lib/data';
import { curvePaths, drawdownAt, nearestIndex, pointAt, replay, tradeR } from '../lib/backtest';
import { price, rFmt } from '../lib/format';
import { TRADES } from '../lib/trades';

const ALL_MARKETS = Object.keys(MARKETS);
const YEARS = ['all', ...Array.from(new Set(TRADES.map((t) => t.d.slice(0, 4))))];
const CAPS: { value: string; label: string }[] = [
  { value: 'none', label: 'No target' },
  { value: '1.5', label: 'Exit at 1.5R' },
  { value: '2', label: 'Exit at 2R' },
  { value: '3', label: 'Exit at 3R' },
  { value: '4', label: 'Exit at 4R' },
];
const W = 900;
const H = 220;
const PAGE = 12;

export function Replay() {
  const [markets, setMarkets] = useState<string[]>(ALL_MARKETS);
  const [year, setYear] = useState('all');
  const [cap, setCap] = useState('none');
  const [showAll, setShowAll] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const capN = cap === 'none' ? null : Number(cap);

  const stats = useMemo(() => replay(TRADES, { markets, year, cap: capN }), [markets, year, capN]);
  const paths = useMemo(() => curvePaths(stats.curve, W, H, 10), [stats.curve]);

  const hp = hover !== null && hover < stats.n ? pointAt(stats.curve, hover, W, H, 10) : null;

  const toggle = (m: string) =>
    setMarkets((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : ALL_MARKETS.filter((x) => x === m || cur.includes(x))));

  const listed = [...stats.trades].reverse();
  const visible = showAll ? listed : listed.slice(0, PAGE);

  return (
    <>
      <h1 className="sr-only">Replay</h1>
      <div className="grid">
        <section className="panel c12" aria-labelledby="ctl-h">
          <div className="ph">
            <h2 id="ctl-h">Replay the recorded set</h2>
            <span className="phr">{TRADES.length} invented trades, {TRADES[0].d} to {TRADES[TRADES.length - 1].d}</span>
          </div>
          <div className="pb btctl">
            <fieldset className="mkts">
              <legend>Markets</legend>
              {ALL_MARKETS.map((m) => (
                <label className="ck" key={m}>
                  <input type="checkbox" checked={markets.includes(m)} onChange={() => toggle(m)} />
                  <b>{m}</b> {MARKETS[m].label}
                </label>
              ))}
            </fieldset>
            <div>
              <label htmlFor="bt-year">Year</label>
              <select id="bt-year" value={year} onChange={(e) => setYear(e.target.value)}>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y === 'all' ? 'Both years' : y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bt-cap">Profit target</label>
              <select id="bt-cap" value={cap} onChange={(e) => setCap(e.target.value)}>
                {CAPS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="pf">
            A target caps every winner at that R. Entry and filter changes would need the price history between fills,
            which this set does not carry, so they are not offered.
          </div>
        </section>

        {stats.n === 0 ? (
          <section className="panel c12">
            <div className="empty" role="status">No trades match. Select at least one market.</div>
          </section>
        ) : (
          <>
            <section className="panel c12" aria-label="Results">
              <div className="pb kpis six">
                <Kpi k="Trades" v={String(stats.n)} s={`${stats.trades[0].d} to ${stats.trades[stats.n - 1].d}`} id="bt-n" />
                <Kpi k="Win rate" v={`${(stats.winRate * 100).toFixed(1)}%`} s={`${stats.wins} of ${stats.n}`} id="bt-win" />
                <Kpi k="Expectancy" v={`${stats.expectancy.toFixed(2)}R`} s="average result per trade" cls={stats.expectancy >= 0 ? 'up' : 'down'} id="bt-exp" />
                <Kpi k="Total" v={rFmt(stats.total)} s="over the whole selection" cls={stats.total >= 0 ? 'up' : 'down'} id="bt-total" />
                <Kpi k="Worst drawdown" v={`${stats.maxDrawdown.toFixed(1)}R`} s="peak to trough" cls="down" id="bt-dd" />
                <Kpi k="Longest flat" v={String(stats.longestFlat)} s="trades below a previous high" cls={stats.longestFlat > 20 ? 'warn' : ''} id="bt-flat" />
              </div>
            </section>

            <section className="panel c8" aria-labelledby="curve-h">
              <div className="ph">
                <h2 id="curve-h">Running total in R</h2>
                <span className="phr">shaded area = drawdown</span>
              </div>
              <div className="pb">
                <div className="chartwrap">
                <svg
                  className="chart"
                  onMouseMove={(e) => {
                    const box = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - box.left) / box.width) * W;
                    setHover(nearestIndex(x, stats.n, W, 10));
                  }}
                  onMouseLeave={() => setHover(null)}
                  viewBox={`0 0 ${W} ${H}`}
                  role="img"
                  aria-label={`Running total over ${stats.n} trades, ending at ${rFmt(stats.total)}, worst drawdown ${stats.maxDrawdown.toFixed(1)}R.`}
                  data-testid="curve"
                >
                  <path className="dd" d={paths.drawdown} />
                  <line className="zr" x1={10} y1={paths.zeroY} x2={W - 10} y2={paths.zeroY} />
                  <path className="ln" d={paths.line} />
                  <text className="zl" x={W - 12} y={paths.zeroY - 4} textAnchor="end">0R</text>
                  {hp && <line className="hl" x1={hp.x} y1={10} x2={hp.x} y2={H - 10} />}
                  {hp && <circle className="hd" cx={hp.x} cy={hp.y} r={4} />}
                </svg>
                {hp && hover !== null && (
                  <div
                    className="readout"
                    data-testid="readout"
                    style={{ left: `${Math.min(84, Math.max(16, (hp.x / W) * 100))}%` }}
                  >
                    <b>Trade {hover + 1}</b> · {stats.trades[hover].m} {stats.trades[hover].d}
                    <br />
                    Running total {rFmt(stats.curve[hover])} · drawdown {drawdownAt(stats.curve, hover).toFixed(1)}R
                  </div>
                )}
                </div>
              </div>
              <div className="pf" data-testid="gaps">
                <b>{stats.gaps}</b> of these {stats.n} lost more than the stop because price gapped through it. Those losses are
                counted at the real fill, not rounded to 1R.
              </div>
            </section>

            <section className="panel c4" aria-labelledby="trades-h">
              <div className="ph">
                <h2 id="trades-h">Trades</h2>
                <span className="phr">newest first</span>
              </div>
              <div className="pb flush wrapscroll tradelist">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Mkt</th>
                      <th className="num">Exit</th>
                      <th className="num">R</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((t) => {
                      const r = tradeR(t, capN);
                      return (
                        <tr key={t.d + t.m}>
                          <td>{t.d}</td>
                          <td>
                            <span className="sym">{t.m}</span> <span className={'pill ' + t.side}>{t.side}</span>
                          </td>
                          <td className="num">{price(t.x, MARKETS[t.m].decimals)}</td>
                          <td className={'num ' + (r >= 0 ? 'up' : 'down')}>{rFmt(r)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {listed.length > PAGE && (
                <div className="pf">
                  <button className="btn sm" type="button" onClick={() => setShowAll((s) => !s)}>
                    {showAll ? `Show the newest ${PAGE}` : `Show all ${listed.length}`}
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}

function Kpi({ k, v, s, cls = '', id }: { k: string; v: string; s: string; cls?: string; id: string }) {
  return (
    <div className="kpi">
      <span className="k">{k}</span>
      <span className={'v sm ' + cls} data-testid={id}>
        {v}
      </span>
      <span className="s">{s}</span>
    </div>
  );
}
