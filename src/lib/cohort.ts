// A batch ("cohort") is one class year on one campus, e.g. PGP Co'27 Mohali. Its term dates,
// points rules, live bidding round and term credit limits live in the database (cohorts and
// cohort_terms, migration 20261216050018_cohorts.sql), so a new batch needs data, not a code change.

export interface CohortTerm {
  term: string;
  starts_on: string; // YYYY-MM-DD
  ends_on: string;
  bidding_opens_on?: string | null; // first bidding phase; with closes, drives the automatic live round
  bidding_closes_on: string | null; // when null, the round counts as over once the term ends
}

export interface CohortRules {
  totalBidPoints: number;
  minBid: number;
  reservePerCredit: number;
  electiveCreditsRequired: number;
}

export interface Cohort extends CohortRules {
  id: string;
  name: string;
  liveBiddingTerms: string[];
  termCreditLimits: Record<string, { min: number; max: number }>;
  terms: CohortTerm[]; // in calendar order
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Terms in the order they happen. */
export function termSequence(terms: CohortTerm[]): string[] {
  return terms.map((t) => t.term);
}

/** The term whose dates contain today, or null in a gap (breaks, placements, orientation). */
export function getCurrentTermCode(terms: CohortTerm[], today: Date = new Date()): string | null {
  const t = day(today);
  return terms.find((r) => t >= r.starts_on && t <= r.ends_on)?.term ?? null;
}

/** Whether a term's bidding round is over, so the Tracker can ask "Did you get these?". */
export function isRoundOver(term: string, terms: CohortTerm[], today: Date = new Date()): boolean {
  const r = terms.find((x) => x.term === term);
  if (!r) return false;
  return day(today) > (r.bidding_closes_on ?? r.ends_on);
}
