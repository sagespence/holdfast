/**
 * Live operations screen: headline numbers, the open positions with a
 * simulated feed, the event tape with filters, a position sizer and the rule
 * list. All live state comes from the simulation reducer owned by App.
 */
import { useMemo, useState, type Dispatch } from 'react';
import { ACCOUNT, MARKETS, RULES } from '../lib/data';
import { price, rFmt, signedUsd, usd } from '../lib/format';
import { atRiskUsd, pnlUsd, positionSize, rMultiple, totals } from '../lib/risk';
import { filterTape, type SimAction, type SimState } from '../lib/sim';
import type { Position } from '../lib/types';

interface Props {
  sim: SimState;
  dispatch: Dispatch<SimAction>;
}

export function Operations({ sim, dispatch }: Props) {
  const t = totals(sim.positions);
  const live = RULES.filter((r) => r.state === 'live').length;
  const paused = RULES.filter((r) => r.state === 'paused').length;

  return (
    <>
      <h1 className="sr-only">Live operations</h1>
      <div className="kpis top">
        <Kpi k="Now at risk" v={usd(t.atRisk)} s={`${((t.atRisk / ACCOUNT.balance) * 100).toFixed(2)}% of ${usd(ACCOUNT.balance)} if every stop fills`} />
        <Kpi k="Open P&L" v={signedUsd(t.pnl)} s={`${rFmt(t.r)} across ${sim.positions.length} positions`} cls={t.pnl >= 0 ? 'up' : 'down'} />
        <Kpi k="Rules" v={`${live} live`} s={`${RULES.length} loaded, ${paused} paused`} />
        <Kpi
          k="New entries"
          v={sim.held ? 'Stopped' : 'Allowed'}
          s={sim.held ? 'Stops still working at the broker' : 'Use the switch in the side rail to stop them'}
          cls={sim.held ? 'warn' : ''}
        />
      </div>

      <div className="grid">
        <section className="panel c7" aria-labelledby="pos-h">
          <div className="ph">
            <h2 id="pos-h">Open positions</h2>
            <span className="phr">
              <button
                className="btn sm"
                type="button"
                onClick={() => dispatch({ type: 'setRunning', running: !sim.running })}
              >
                {sim.running ? 'Pause feed' : 'Resume feed'}
              </button>
            </span>
          </div>
          <PositionsTable sim={sim} />
          <div className="pf">
            Size is set so each trade risks a fixed share of the account, rounded down. At risk is measured from the
            last price to the stop, because that is what is still on the table now. Click a column to sort.
          </div>
        </section>

        <Tape sim={sim} />

        <section className="panel c5" aria-labelledby="rules-h">
          <div className="ph">
            <h2 id="rules-h">Rules</h2>
            <span className="phr">{live} live</span>
          </div>
          <div className="pb flush">
            {RULES.map((r) => (
              <div className="rrow" key={r.id}>
                <div className="rtop">
                  <b>{r.id}</b> <span className="rn">{r.name}</span>
                  <span className={'pill ' + (sim.held && r.state === 'live' ? 'paused' : r.state)}>
                    {sim.held && r.state === 'live' ? 'held' : r.state}
                  </span>
                </div>
                <div className="rmk">{r.markets.join(', ')}</div>
                <div className="rcl">{r.says}</div>
              </div>
            ))}
          </div>
          <div className="pf">A paused rule still holds its stops. It evaluates and skips, and every skip is on the tape.</div>
        </section>

        <Sizer />
      </div>
    </>
  );
}

function Kpi({ k, v, s, cls = '' }: { k: string; v: string; s: string; cls?: string }) {
  return (
    <div className="kpi">
      <span className="k">{k}</span>
      <span className={'v ' + cls}>{v}</span>
      <span className="s">{s}</span>
    </div>
  );
}

type SortKey = 'market' | 'size' | 'entry' | 'last' | 'r' | 'pnl' | 'risk' | 'rule';

const COLUMNS: { key: SortKey; label: string; num: boolean }[] = [
  { key: 'market', label: 'Market', num: false },
  { key: 'size', label: 'Size', num: true },
  { key: 'entry', label: 'Entry', num: true },
  { key: 'last', label: 'Last', num: true },
  { key: 'r', label: 'R', num: true },
  { key: 'pnl', label: 'P&L', num: true },
  { key: 'risk', label: 'At risk', num: true },
  { key: 'rule', label: 'Rule', num: false },
];

/** The value a column sorts by. */
export function sortValue(p: Position, key: SortKey): number | string {
  switch (key) {
    case 'market': return p.market;
    case 'size': return p.size;
    case 'entry': return p.entry;
    case 'last': return p.last;
    case 'r': return rMultiple(p.side, p.entry, p.stop, p.last);
    case 'pnl': return pnlUsd(p);
    case 'risk': return atRiskUsd(p);
    case 'rule': return p.rule;
  }
}

function PositionsTable({ sim }: { sim: SimState }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null);
  const rows = useMemo(() => {
    if (!sort) return sim.positions;
    return [...sim.positions].sort((a, b) => {
      const x = sortValue(a, sort.key);
      const y = sortValue(b, sort.key);
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return c * sort.dir;
    });
  }, [sim.positions, sort]);

  const onSort = (key: SortKey) =>
    setSort((s) => (s && s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  return (
    <div className="pb flush wrapscroll">
      <table>
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th
                key={c.key}
                className={c.num ? 'num' : ''}
                aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
              >
                <button type="button" className="sortbtn" onClick={() => onSort(c.key)}>
                  {c.label}
                  <span className="sortmark" aria-hidden="true">
                    {sort?.key === c.key ? (sort.dir === 1 ? '▲' : '▼') : ''}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const r = rMultiple(p.side, p.entry, p.stop, p.last);
            const pnl = pnlUsd(p);
            const move = sim.moves[p.id] ?? 0;
            return (
              <tr key={p.id} data-testid={`row-${p.id}`}>
                <td>
                  <span className="sym">{p.market}</span> <span className={'pill ' + p.side}>{p.side}</span>
                  <span className="mlabel">{MARKETS[p.market]?.label}</span>
                </td>
                <td className="num">{p.size}</td>
                <td className="num">{price(p.entry, p.decimals)}</td>
                <td className="num">
                  <span key={sim.priceStep} className={'tick' + (move > 0 ? ' up' : move < 0 ? ' down' : '')}>
                    {price(p.last, p.decimals)}
                  </span>
                </td>
                <td className={'num ' + (r >= 0 ? 'up' : 'down')}>{rFmt(r)}</td>
                <td className={'num ' + (pnl >= 0 ? 'up' : 'down')}>{signedUsd(pnl)}</td>
                <td className="num">{usd(atRiskUsd(p))}</td>
                <td>{p.rule}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const KINDS = ['all', 'eval', 'order', 'fill', 'stop', 'warn', 'block'] as const;

function Tape({ sim }: { sim: SimState }) {
  const [kind, setKind] = useState<string>('all');
  const [rule, setRule] = useState<string>('all');
  const shown = filterTape(sim.tape, kind, rule);

  return (
    <section className="panel c5" aria-labelledby="tape-h">
      <div className="ph">
        <h2 id="tape-h">Tape</h2>
        <span className="phr" data-testid="tape-count">
          {shown.length} {shown.length === 1 ? 'line' : 'lines'}
        </span>
      </div>
      <div className="pb divider tapectl">
        <div className="seg" role="group" aria-label="Filter by kind">
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
        <label className="inline">
          <span className="sr-only">Filter by rule</span>
          <select value={rule} onChange={(e) => setRule(e.target.value)} aria-label="Filter by rule">
            <option value="all">All rules</option>
            {RULES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="pb flush tape" aria-live="polite" aria-relevant="additions">
        {shown.length === 0 ? (
          <div className="empty">No lines match these filters yet.</div>
        ) : (
          shown.map((l) => (
            <div className="tl" key={l.id} data-kind={l.kind}>
              <span className="tt">{l.time}</span>
              <span className="tr">{l.rule}</span>
              <span className="tk">{l.kind}</span>
              <span className="tx">{l.text}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

/** Parse a form value as a number; blank or junk becomes NaN. */
function num(v: string): number {
  return v.trim() === '' ? NaN : Number(v);
}

function Sizer() {
  const [market, setMarket] = useState('ES');
  const [account, setAccount] = useState(String(ACCOUNT.balance));
  const [riskPct, setRiskPct] = useState('0.5');
  const [entry, setEntry] = useState('6152.75');
  const [stop, setStop] = useState('6139.25');
  const m = MARKETS[market];
  const res = positionSize({
    account: num(account),
    riskPct: num(riskPct),
    entry: num(entry),
    stop: num(stop),
    pointValue: m.pointValue,
  });
  const side = num(stop) < num(entry) ? 'long' : num(stop) > num(entry) ? 'short' : '';

  return (
    <section className="panel c7" aria-labelledby="sizer-h">
      <div className="ph">
        <h2 id="sizer-h">Position sizer</h2>
        <span className="phr">fixed share of account per trade</span>
      </div>
      <div className="pb">
        <div className="sizegrid fld">
          <div>
            <label htmlFor="sz-market">Market</label>
            <select id="sz-market" value={market} onChange={(e) => setMarket(e.target.value)}>
              {Object.entries(MARKETS).map(([k, v]) => (
                <option key={k} value={k}>
                  {k} · {v.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sz-account">Account ($)</label>
            <input id="sz-account" type="number" inputMode="decimal" value={account} onChange={(e) => setAccount(e.target.value)} />
          </div>
          <div>
            <label htmlFor="sz-risk">Risk per trade (%)</label>
            <input id="sz-risk" type="number" step="0.05" inputMode="decimal" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} />
          </div>
          <div>
            <label htmlFor="sz-entry">Entry</label>
            <input id="sz-entry" type="number" step="any" inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} />
          </div>
          <div>
            <label htmlFor="sz-stop">Stop</label>
            <input id="sz-stop" type="number" step="any" inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} />
          </div>
          <div>
            <span className="lab">Point value</span>
            <div className="ro">{usd(m.pointValue)} per point</div>
          </div>
        </div>

        <div className="sizeout" aria-live="polite">
          <div className="kpi">
            <span className="k">Contracts</span>
            <span className={'v ' + (res.reason ? 'warn' : '')} data-testid="sz-contracts">
              {res.contracts}
            </span>
            <span className="s">{side ? `${side}, rounded down` : 'set a stop away from entry'}</span>
          </div>
          <div className="kpi">
            <span className="k">Budget</span>
            <span className="v sm">{Number.isFinite(res.budget) ? usd(res.budget) : '—'}</span>
            <span className="s">most this trade may lose</span>
          </div>
          <div className="kpi">
            <span className="k">Per contract</span>
            <span className="v sm">{Number.isFinite(res.perContract) ? usd(res.perContract) : '—'}</span>
            <span className="s">loss if the stop fills</span>
          </div>
          <div className="kpi">
            <span className="k">Actually risked</span>
            <span className="v sm" data-testid="sz-risked">{usd(res.risked)}</span>
            <span className="s">at this size</span>
          </div>
        </div>
        {res.reason && (
          <p className="note warnbox" role="status">
            {res.reason}
          </p>
        )}
      </div>
      <div className="pf">A gap through the stop can lose more than the budget. The replay screen counts how often that happened.</div>
    </section>
  );
}
