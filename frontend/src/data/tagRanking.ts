import { useMemo } from "react";
import { parseLocalDate, todayLocal } from "@/utils/dates";
import { collatorFor } from "@/utils/intl";
import { useEntries } from "./hooks";
import type { Entry, Tag } from "./types";

// Spec 4.6, tag order: most likely first. A "frecency" score (frequency and recency, as in Firefox's address bar):
// every use of a tag adds a weight that halves every HALF_LIFE_DAYS, so a few uses in the last two weeks outweigh
// many from months ago. With a category chosen, its own scores decide first; the overall score breaks ties
// (including tags never used with that category), then the name.
const HALF_LIFE_DAYS = 14;
const DAY_MS = 86_400_000;

type Scores = { overall: Map<string, number>; byCategory: Map<string, Map<string, number>> };

// Kept while the entries and the day stay the same, so opening a form doesn't go through every entry again.
let kept: { entries: Entry[]; day: string; scores: Scores } | null = null;
const scoresOf = (entries: Entry[]): Scores => {
  const day = todayLocal();
  if (kept?.entries !== entries || kept.day !== day) kept = { entries, day, scores: computeScores(entries, day) };
  return kept.scores;
};

const computeScores = (transactions: Entry[], day: string): Scores => {
    const today = parseLocalDate(day).getTime();
    const overall = new Map<string, number>();
    const byCategory = new Map<string, Map<string, number>>();
    for (const tx of transactions) {
      if (!tx.tagIds.length) continue;
      const age = Math.max(0, (today - parseLocalDate(tx.date).getTime()) / DAY_MS);
      const weight = Math.pow(0.5, age / HALF_LIFE_DAYS);
      let inCategory = byCategory.get(tx.categoryId);
      if (!inCategory) byCategory.set(tx.categoryId, (inCategory = new Map()));
      for (const tagId of tx.tagIds) {
        overall.set(tagId, (overall.get(tagId) ?? 0) + weight);
        inCategory.set(tagId, (inCategory.get(tagId) ?? 0) + weight);
      }
    }
    return { overall, byCategory };
};

// Tags in the order to offer them for this category (or for the whole app with none chosen).
export const useRankedTags = (tags: Tag[], categoryId: string | null, lang: string) => {
  const { overall, byCategory } = scoresOf(useEntries());
  return useMemo(() => {
    const own = categoryId ? byCategory.get(categoryId) : undefined;
    const collator = collatorFor(lang);
    return [...tags].sort(
      (a, b) =>
        (own?.get(b.id) ?? 0) - (own?.get(a.id) ?? 0) ||
        (overall.get(b.id) ?? 0) - (overall.get(a.id) ?? 0) ||
        collator.compare(a.name, b.name)
    );
  }, [tags, categoryId, lang, overall, byCategory]);
};
