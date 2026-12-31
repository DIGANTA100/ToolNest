export interface GradeScale {
  name: string;
  best: number;
  grades: [string, number][];
}

export const gradeScales: Record<string, GradeScale> = {
  bd: {
    name: 'Bangladesh university (4.00)',
    best: 4,
    grades: [['A+', 4], ['A', 3.75], ['A-', 3.5], ['B+', 3.25], ['B', 3], ['B-', 2.75], ['C+', 2.5], ['C', 2.25], ['D', 2], ['F', 0]],
  },
  us: {
    name: 'United States (4.0)',
    best: 4,
    grades: [['A', 4], ['A-', 3.7], ['B+', 3.3], ['B', 3], ['B-', 2.7], ['C+', 2.3], ['C', 2], ['C-', 1.7], ['D+', 1.3], ['D', 1], ['F', 0]],
  },
  ssc: {
    name: 'Bangladesh SSC and HSC (5.00)',
    best: 5,
    grades: [['A+', 5], ['A', 4], ['A-', 3.5], ['B', 3], ['C', 2], ['D', 1], ['F', 0]],
  },
};

export interface GradeRow {
  points: number;
  credits: number;
}

/** Average of the points, where a course with more credits counts for more. */
export function gradeAverage(rows: GradeRow[]): { average: number; credits: number; points: number } | null {
  const credits = rows.reduce((sum, row) => sum + row.credits, 0);
  if (credits === 0) return null;
  const points = rows.reduce((sum, row) => sum + row.points * row.credits, 0);
  return { average: points / credits, credits, points };
}
