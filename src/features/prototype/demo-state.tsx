"use client";

import {
  createContext,
  use,
  useMemo,
  useReducer,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type Scenario = "final" | "leading" | "open" | "paused";
export type PlayerStatus =
  "active" | "preassigned" | "sold" | "unsold" | "waiting";

export interface DemoPlayer {
  amount: null | number;
  id: string;
  name: string;
  role: string;
  startingPrice: number;
  status: PlayerStatus;
  teamId: null | string;
  tierId: string;
}
export interface DemoBid {
  amount: number;
  id: number;
  teamId: string;
  time: string;
}
export interface DemoSale {
  amount: number;
  id: string;
  playerId: string;
  playerName: string;
  source: "bid" | "direct";
  teamId: string;
}
export interface DemoTeam {
  color: string;
  id: string;
  name: string;
  remaining: number;
  roster: DemoPlayer[];
  spent: number;
}

export const BUDGET = 10_000;
export const INCREMENT = 100;
export const MAX_ROSTER = 8;
export const MIN_ROSTER = 6;
export const YOUR_TEAM = "meghna";

const TEAMS = [
  { color: "#2f62d9", id: "padma", name: "Padma Kings" },
  { color: "#0f6b5c", id: "meghna", name: "Meghna Tigers" },
  { color: "#7b2f8f", id: "jamuna", name: "Jamuna Riders" },
  { color: "#c2185b", id: "surma", name: "Surma Strikers" },
  { color: "#5b6b1f", id: "teesta", name: "Teesta Falcons" },
  { color: "#8a4b1a", id: "karnaphuli", name: "Karnaphuli Lions" },
];

export const TIERS = [
  { id: "a", label: "Tier A", max: 2, min: 1, startingPrice: 1000 },
  { id: "b", label: "Tier B", max: 3, min: 2, startingPrice: 500 },
  { id: "c", label: "Tier C", max: 4, min: 2, startingPrice: 200 },
];
export const ACTIVE_TIER = "b";

type Seed = [string, string, string, string, PlayerStatus, string?, number?];
const SEEDS: Seed[] = [
  ["r1", "Zubair Hasan", "a", "Batter", "preassigned", "padma"],
  ["r2", "Farhan Nabil", "a", "All-rounder", "preassigned", "meghna"],
  ["r3", "Omar Siddique", "a", "Bowler", "preassigned", "surma"],
  ["p1", "Tanvir Rahman", "a", "Batter", "sold", "padma", 4200],
  ["p2", "Imran Kabir", "a", "All-rounder", "sold", "surma", 3900],
  ["p3", "Nayeem Islam", "a", "Bowler", "sold", "jamuna", 3100],
  ["p4", "Shafin Ahmed", "a", "Wicketkeeper", "sold", "teesta", 3600],
  ["p5", "Rafi Chowdhury", "a", "All-rounder", "sold", "meghna", 4500],
  ["p6", "Mahin Talukder", "a", "Bowler", "sold", "karnaphuli", 2800],
  ["p8", "Rakib Sarker", "b", "Bowler", "sold", "jamuna", 1800],
  ["p9", "Sabbir Mollah", "b", "Batter", "sold", "karnaphuli", 1500],
  ["p10", "Jahid Alam", "b", "Bowler", "sold", "padma", 1200],
  ["p11", "Nafis Munshi", "b", "Wicketkeeper", "unsold"],
  ["p12", "Tamjid Bari", "b", "Batter", "sold", "teesta", 2100],
  ["p7", "Arif Hossain", "b", "All-rounder", "active"],
  ["p13", "Rezaul Haque", "b", "Bowler", "waiting"],
  ["p14", "Kamrul Bhuiyan", "b", "All-rounder", "waiting"],
  ["p15", "Shuvo Das", "b", "Batter", "waiting"],
  ["p16", "Mehedi Pathan", "b", "Bowler", "waiting"],
  ["p17", "Rony Mia", "c", "Batter", "waiting"],
  ["p18", "Asif Mahmud", "c", "Bowler", "waiting"],
  ["p19", "Siam Khandaker", "c", "Bowler", "waiting"],
  ["p20", "Hridoy Paul", "c", "Batter", "waiting"],
  ["p21", "Liton Gazi", "c", "All-rounder", "waiting"],
  ["p22", "Emon Sheikh", "c", "Wicketkeeper", "waiting"],
  ["p23", "Parvez Akand", "c", "Batter", "waiting"],
  ["p24", "Tuhin Biswas", "c", "Bowler", "waiting"],
];

const SEED_PLAYERS: DemoPlayer[] = SEEDS.map(
  ([id, name, tierId, role, status, teamId, amount]) => ({
    amount: amount ?? null,
    id,
    name,
    role,
    startingPrice: TIERS.find((tier) => tier.id === tierId)!.startingPrice,
    status,
    teamId: teamId ?? null,
    tierId,
  }),
);

/** Newest first, the order an Auction feed reads in. */
const SEED_SALES: DemoSale[] = SEED_PLAYERS.filter(
  (player) => player.status === "sold",
)
  .map((player) => ({
    amount: player.amount!,
    id: `sale-${player.id}`,
    playerId: player.id,
    playerName: player.name,
    source: "bid" as const,
    teamId: player.teamId!,
  }))
  .reverse();

const START_SECONDS = 20 * 3600 + 14 * 60 + 5;
function timeAt(step: number): string {
  const total = START_SECONDS + step * 4;
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

const OPENING: [string, number][] = [
  ["padma", 500],
  ["surma", 600],
  ["padma", 700],
  ["jamuna", 1200],
  ["surma", 1300],
  ["padma", 1400],
];
function bidsFor(scenario: Scenario): DemoBid[] {
  const list: [string, number][] =
    scenario === "leading" ? [...OPENING, [YOUR_TEAM, 1500]] : OPENING;
  return list.map(([teamId, amount], id) => ({
    amount,
    id,
    teamId,
    time: timeAt(id),
  }));
}

export const REJECTIONS = [
  { amount: 1300, reason: "Below the next Bid of 1,400 cr", time: "20:14:21" },
  { amount: 6200, reason: "Only 5,500 cr remain", time: "20:11:48" },
  { amount: 1100, reason: "Below the next Bid of 1,200 cr", time: "20:09:02" },
  { amount: 2300, reason: "Bidding had closed", time: "20:07:37" },
];

export const PLAYER_FIELDS = [
  { label: "Player ID", value: "TH-0417" },
  { label: "Batting", value: "Right hand" },
  { label: "Bowling", value: "Left-arm spin" },
  { label: "Positions", value: "Top order, Finisher, Slip" },
];

interface State {
  /** Epoch milliseconds the looping demo clock is measured from. */
  anchor: number;
  activeId: string;
  bids: DemoBid[];
  directSales: DemoSale[];
  reversedIds: string[];
  scenario: Scenario;
}
type Action =
  | { now: number; teamId: string; amount: number; type: "bid" }
  | { now: number; playerId: string; type: "offer" }
  | { now: number; scenario: Scenario; type: "scenario" }
  | { saleId: string; type: "reverse" }
  | { sale: DemoSale; type: "direct" };

const INITIAL: State = {
  activeId: "p7",
  anchor: 0,
  bids: bidsFor("open"),
  directSales: [],
  reversedIds: [],
  scenario: "open",
};

function totalFor(scenario: Scenario): number {
  return scenario === "final" ? 5 : 30;
}
function remainingAt(now: number, anchor: number, total: number): number {
  return total - ((Math.max(0, now - anchor) / 1000) % total);
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "bid": {
      const total = totalFor(state.scenario);
      // A Bid in the final five seconds puts five seconds back on the clock.
      const late = remainingAt(action.now, state.anchor, total) < 5;
      return {
        ...state,
        anchor: late ? action.now - (total - 5) * 1000 : state.anchor,
        bids: [
          ...state.bids,
          {
            amount: action.amount,
            id: state.bids.length,
            teamId: action.teamId,
            time: timeAt(state.bids.length),
          },
        ],
      };
    }
    case "direct":
      return { ...state, directSales: [action.sale, ...state.directSales] };
    case "offer":
      return {
        ...state,
        activeId: action.playerId,
        anchor: action.now,
        bids: [],
        scenario: "open",
      };
    case "reverse":
      return { ...state, reversedIds: [...state.reversedIds, action.saleId] };
    case "scenario":
      return {
        ...state,
        activeId: "p7",
        anchor: action.now,
        bids: bidsFor(action.scenario),
        scenario: action.scenario,
      };
  }
}

function derive(state: State) {
  const sales = [...state.directSales, ...SEED_SALES].filter(
    (sale) => !state.reversedIds.includes(sale.id),
  );
  const saleByPlayer = new Map(sales.map((sale) => [sale.playerId, sale]));
  const players = SEED_PLAYERS.map((player): DemoPlayer => {
    if (player.status === "preassigned") return player;
    const sale = saleByPlayer.get(player.id);
    if (sale)
      return {
        ...player,
        amount: sale.amount,
        status: "sold",
        teamId: sale.teamId,
      };
    const base = { ...player, amount: null, teamId: null };
    if (player.id === state.activeId) return { ...base, status: "active" };
    // A reversed Sale, like an unbid Player, goes to the Unsold Pool.
    return {
      ...base,
      status:
        player.status === "sold" || player.status === "unsold"
          ? "unsold"
          : "waiting",
    };
  });
  const teams: DemoTeam[] = TEAMS.map((team) => {
    const roster = players.filter((player) => player.teamId === team.id);
    const spent = roster.reduce((sum, player) => sum + (player.amount ?? 0), 0);
    return { ...team, remaining: BUDGET - spent, roster, spent };
  });
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const activePlayer = players.find((player) => player.id === state.activeId)!;
  const topBid = state.bids.at(-1) ?? null;
  const you = teamById.get(YOUR_TEAM)!;
  const paused = state.scenario === "paused";
  const youLead = topBid?.teamId === YOUR_TEAM;
  const slotsToMinimum = Math.max(0, MIN_ROSTER - you.roster.length - 1);
  const tiers = TIERS.map((tier) => {
    const own = players.filter(
      (player) => player.tierId === tier.id && player.status !== "preassigned",
    );
    const offered = own.filter((player) => player.status !== "waiting").length;
    return {
      ...tier,
      active: tier.id === ACTIVE_TIER,
      complete: offered === own.length,
      offered,
      total: own.length,
    };
  });
  return {
    activePlayer,
    anchor: state.anchor,
    bids: state.bids,
    canBid: !paused && !youLead,
    leader: topBid ? teamById.get(topBid.teamId)! : null,
    nextAmount: topBid ? topBid.amount + INCREMENT : activePlayer.startingPrice,
    paused,
    players,
    price: topBid?.amount ?? activePlayer.startingPrice,
    /** Highest Bid that still leaves the cheapest Starting Price per open slot. */
    safeMax: you.remaining - slotsToMinimum * TIERS.at(-1)!.startingPrice,
    sales,
    scenario: state.scenario,
    team: (id: null | string) => (id ? teamById.get(id) : undefined),
    teams,
    tier: tiers.find((tier) => tier.id === activePlayer.tierId)!,
    tiers,
    topBid,
    waiting: players.filter(
      (player) => player.status === "waiting" && player.tierId === ACTIVE_TIER,
    ),
    you,
    youLead,
  };
}

type Demo = ReturnType<typeof derive> & {
  bid: (amount: number) => void;
  directSale: (playerId: string, teamId: string, amount: number) => void;
  offer: (playerId: string) => void;
  reverse: (saleId: string) => void;
  rivalBid: () => void;
  setScenario: (scenario: Scenario) => void;
};

const DemoContext = createContext<Demo | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const demo = useMemo<Demo>(() => {
    const view = derive(state);
    return {
      ...view,
      bid: (amount) => {
        if (!view.canBid || amount < view.nextAmount) return;
        if (amount > view.you.remaining) return;
        dispatch({ amount, now: Date.now(), teamId: YOUR_TEAM, type: "bid" });
      },
      directSale: (playerId, teamId, amount) => {
        const player = view.players.find((item) => item.id === playerId);
        if (!player) return;
        dispatch({
          sale: {
            amount,
            id: `direct-${playerId}-${state.directSales.length}`,
            playerId,
            playerName: player.name,
            source: "direct",
            teamId,
          },
          type: "direct",
        });
      },
      offer: (playerId) =>
        dispatch({ now: Date.now(), playerId, type: "offer" }),
      reverse: (saleId) => dispatch({ saleId, type: "reverse" }),
      rivalBid: () => {
        const rivals = view.teams.filter(
          (team) =>
            team.id !== YOUR_TEAM &&
            team.id !== view.leader?.id &&
            team.remaining >= view.nextAmount,
        );
        const rival = rivals[state.bids.length % Math.max(1, rivals.length)];
        if (!rival || view.paused) return;
        dispatch({
          amount: view.nextAmount,
          now: Date.now(),
          teamId: rival.id,
          type: "bid",
        });
      },
      setScenario: (scenario) =>
        dispatch({ now: Date.now(), scenario, type: "scenario" }),
    };
  }, [state]);
  return <DemoContext value={demo}>{children}</DemoContext>;
}

export function useDemo(): Demo {
  const demo = use(DemoContext);
  if (!demo) throw new Error("useDemo needs a DemoProvider");
  return demo;
}

const TICK_MS = 100;
function subscribe(onTick: () => void): () => void {
  const interval = setInterval(onTick, TICK_MS);
  return () => clearInterval(interval);
}
const readNow = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;
const readServerNow = () => null;

/** The current time in tenths, or null while the page hydrates. */
export function useNow(): null | number {
  return useSyncExternalStore<null | number>(subscribe, readNow, readServerNow);
}

/** The looping demo countdown. It holds still while the Auction is Paused. */
export function useClock() {
  const { anchor, paused, scenario } = useDemo();
  const now = useNow();
  const total = totalFor(scenario);
  const remaining = paused
    ? 18
    : now === null
      ? total
      : remainingAt(now, anchor, total);
  const final = !paused && remaining <= 5;
  return {
    final,
    fraction: remaining / total,
    paused,
    remaining,
    text: final ? remaining.toFixed(1) : String(Math.ceil(remaining)),
    total,
  };
}
