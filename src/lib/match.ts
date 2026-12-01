import type { Job, WorkerProfile, ExperienceBand } from '../types';

const ORDER: ExperienceBand[] = ['fresher', '1_2', '3_5', '5_plus'];

/** A simple 0 to 100 fit: trade 40, experience 25, education 20, city 15. */
export function matchScore(w: WorkerProfile, j: Job): number {
  let score = 0;
  // Two "Other" trades can be different work: the typed work must be in the job title.
  const sameTrade =
    w.trade === 'other' ? !!w.customTrade && j.title.toLowerCase().includes(w.customTrade.toLowerCase()) : w.trade === j.trade;
  if (w.trade && sameTrade) score += 40;
  if (w.experience && ORDER.indexOf(w.experience) >= ORDER.indexOf(j.experience)) score += 25;
  else if (w.experience && ORDER.indexOf(w.experience) === ORDER.indexOf(j.experience) - 1) score += 12;
  if (j.qualifications.length === 0 || j.qualifications.some((q) => w.qualifications.includes(q))) score += 20;
  const wc = w.location?.city?.trim().toLowerCase();
  if (wc && wc === j.location.city.trim().toLowerCase()) score += 15;
  else if (w.willingToRelocate) score += 8;
  return score;
}
