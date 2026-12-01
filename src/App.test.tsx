import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  window.location.hash = '';
});

describe('shell', () => {
  it('says the data is simulated and not advice', () => {
    render(<App autoTick={false} />);
    expect(screen.getByRole('note')).toHaveTextContent(/Simulated data, not advice/);
  });

  it('navigates to Replay and back through the hash', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    await user.click(screen.getByRole('link', { name: /Replay/ }));
    expect(await screen.findByRole('heading', { name: 'Replay' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Live operations/ }));
    expect(await screen.findByRole('heading', { name: 'Live operations' })).toBeInTheDocument();
  });
});

describe('status bar', () => {
  it('does not repeat risk and P&L above the live KPIs, but shows them on Replay', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    const bar = screen.getByRole('banner');
    expect(within(bar).queryByText('Open risk')).toBeNull();
    await user.click(screen.getByRole('link', { name: /Replay/ }));
    expect(await within(bar).findByText('Open risk')).toBeInTheDocument();
  });

  it('keeps the long disclaimer behind a Details toggle', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    const details = screen.getByRole('note').querySelector('details')!;
    expect(details.open).toBe(false);
    await user.click(screen.getByText('Details'));
    expect(details.open).toBe(true);
    expect(screen.getByRole('note')).toHaveTextContent(/nothing on this page is a recommendation/);
  });
});

describe('live operations', () => {
  it('stops new entries from the rail switch and says so everywhere', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    const kill = screen.getByRole('button', { name: /Stop new entries/ });
    expect(kill).toHaveAttribute('aria-pressed', 'false');
    await user.click(kill);
    expect(kill).toHaveAttribute('aria-pressed', 'true');
    expect(kill).toHaveTextContent('Entries stopped');
    expect(screen.getByTestId('engine-state')).toHaveTextContent('holding');
    expect(screen.getByText(/Operator stopped new entries/)).toBeInTheDocument();
    expect(screen.getAllByText('held').length).toBeGreaterThan(0);
  });

  it('filters the tape by kind and by rule', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    const tape = screen.getByRole('region', { name: 'Tape' });
    await user.click(within(tape).getByRole('button', { name: 'warn' }));
    expect(screen.getByTestId('tape-count')).toHaveTextContent('1 line');
    await user.selectOptions(within(tape).getByLabelText('Filter by rule'), 'R-11');
    expect(screen.getByTestId('tape-count')).toHaveTextContent('0 lines');
    expect(within(tape).getByText(/No lines match/)).toBeInTheDocument();
    await user.click(within(tape).getByRole('button', { name: 'all' }));
    expect(screen.getByTestId('tape-count')).toHaveTextContent('4 lines');
  });

  it('sorts positions by P&L, then reverses on a second click', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    const table = screen.getByRole('region', { name: 'Open positions' });
    const firstMarket = () => within(table).getAllByRole('row')[1].querySelector('.sym')!.textContent;
    await user.click(within(table).getByRole('button', { name: /P&L/ }));
    expect(firstMarket()).toBe('NQ'); // the one losing position
    await user.click(within(table).getByRole('button', { name: /P&L/ }));
    expect(firstMarket()).toBe('ES'); // the biggest winner
  });

  it('re-sizes the trade as the stop moves', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    expect(screen.getByTestId('sz-contracts')).toHaveTextContent('9');
    const stop = screen.getByLabelText('Stop');
    await user.clear(stop);
    await user.type(stop, '6125.75');
    expect(screen.getByTestId('sz-contracts')).toHaveTextContent('4'); // 27 pts * $50 = $1,350 each
    await user.clear(stop);
    await user.type(stop, '6152.75');
    expect(screen.getByTestId('sz-contracts')).toHaveTextContent('0');
    expect(screen.getByRole('status')).toHaveTextContent(/risk per contract is zero/);
  });

  it('pauses and resumes the feed', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    await user.click(screen.getByRole('button', { name: 'Pause feed' }));
    expect(screen.getByTestId('feed-state')).toHaveTextContent('paused');
    await user.click(screen.getByRole('button', { name: 'Resume feed' }));
    expect(screen.getByTestId('feed-state')).toHaveTextContent('simulated');
  });
});

describe('live clock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ticks on its own and stops when paused', () => {
    render(<App />);
    expect(screen.getByTestId('clock')).toHaveTextContent('13:22:41');
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByTestId('clock')).toHaveTextContent('13:22:44');
    act(() => screen.getByRole('button', { name: 'Pause feed' }).click());
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByTestId('clock')).toHaveTextContent('13:22:44');
  });
});

describe('replay', () => {
  beforeEach(() => {
    window.location.hash = '#/replay';
  });

  it('shows the full set by default', () => {
    render(<App autoTick={false} />);
    expect(screen.getByTestId('bt-n')).toHaveTextContent('96');
    expect(screen.getByTestId('bt-total')).toHaveTextContent('+34.8R');
    expect(screen.getByTestId('gaps')).toHaveTextContent('2 of these 96');
  });

  it('recomputes when a market is dropped', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    await user.click(screen.getByRole('checkbox', { name: /ES/ }));
    expect(screen.getByTestId('bt-n')).toHaveTextContent('80');
  });

  it('caps winners at the chosen target', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    const before = screen.getByTestId('bt-total').textContent;
    await user.selectOptions(screen.getByLabelText('Profit target'), '2');
    expect(screen.getByTestId('bt-total').textContent).not.toBe(before);
  });

  it('shows an empty state with no markets selected', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    for (const box of screen.getAllByRole('checkbox')) await user.click(box);
    expect(screen.getByRole('status')).toHaveTextContent(/No trades match/);
  });

  it('expands the trade list', async () => {
    const user = userEvent.setup();
    render(<App autoTick={false} />);
    const list = screen.getByRole('region', { name: 'Trades' });
    expect(within(list).getAllByRole('row')).toHaveLength(13);
    await user.click(within(list).getByRole('button', { name: 'Show all 96' }));
    expect(within(list).getAllByRole('row')).toHaveLength(97);
  });
});
