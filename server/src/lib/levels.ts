// Points come from other members' likes, one each. These are the points each level starts at.
export const LEVELS = [0, 5, 15, 40, 100, 250, 500, 1000, 2000] as const;
export const LEVEL_NAMES = ["New member", "Regular", "Contributor", "Helper", "Guide", "Mentor", "Champion", "Elder", "Legend"];

export const levelOf = (points: number) => LEVELS.filter((from) => points >= from).length;
export const levelNames = (own: string[] | null) => LEVEL_NAMES.map((name, i) => own?.[i]?.trim() || name);

/** Where someone is: their level, its name, and how many points to the next one (null at the top). */
export function standing(points: number, own: string[] | null) {
  const level = levelOf(points);
  const next = LEVELS[level];
  return { points, level, name: levelNames(own)[level - 1]!, toNext: next === undefined ? null : next - points, from: LEVELS[level - 1]!, next: next ?? null };
}
