import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  getCountryGradeSystem,
  getAllGrades,
  formatGradeLabel,
  getSecondaryTracks,
  CountryCode,
  GradeItem,
  EducationStage,
  SecondaryTrack
} from '../utils/gradeTaxonomy';
import { getCsvCacheSync, loadCsvCache } from '../data/courses-cache';
import type { CourseData } from '../components/CourseCard';


export interface UseDynamicGradesOptions {
  /** Country code (defaults to 'YE') */
  country?: CountryCode;
  /** Automatically calculate course counts from courses cache */
  autoFetchCounts?: boolean;
  /** Restrict to specific stage ID ('basic' | 'secondary' etc.) */
  filterStage?: string;
  /** Only treat grades with > 0 courses as available */
  onlyWithCourses?: boolean;
}

export interface UseDynamicGradesResult {
  country: CountryCode;
  setCountry: (country: CountryCode) => void;
  stages: EducationStage[];
  allGrades: GradeItem[];
  counts: Record<number, number>;
  availableGrades: number[];
  totalCoursesCount: number;
  isLoading: boolean;
  getTracksForGrade: (grade: number) => SecondaryTrack[];
  formatGrade: (grade?: number | null, style?: 'full' | 'short' | 'compact') => string;
}

export function useDynamicGrades(options: UseDynamicGradesOptions = {}): UseDynamicGradesResult {
  const [country, setCountry] = useState<CountryCode>(options.country || 'YE');
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [isLoading, setIsLoading] = useState(false);

  // Sync country if prop changes
  useEffect(() => {
    if (options.country && options.country !== country) {
      setCountry(options.country);
    }
  }, [options.country]);

  // Compute or fetch course counts
  useEffect(() => {
    if (options.autoFetchCounts === false) return;

    const computeCounts = (courses: CourseData[]) => {
      const tally: Record<number, number> = {};
      for (const course of courses) {
        if (typeof course.grade === 'number' && course.grade > 0) {
          tally[course.grade] = (tally[course.grade] || 0) + 1;
        }
      }
      setCounts(tally);
    };

    const cached = getCsvCacheSync();
    if (cached && cached.length > 0) {
      computeCounts(cached);
    } else {
      setIsLoading(true);
      loadCsvCache()
        .then(courses => {
          computeCounts(courses);
        })
        .catch(err => {
          console.warn('Failed to load courses cache in useDynamicGrades:', err);
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [options.autoFetchCounts]);

  const system = useMemo(() => getCountryGradeSystem(country), [country]);

  const stages = useMemo(() => {
    let result = system.stages;
    if (options.filterStage) {
      result = result.filter(s => s.id === options.filterStage);
    }
    return result;
  }, [system, options.filterStage]);

  const allGrades = useMemo(() => {
    return stages.flatMap(s => s.grades);
  }, [stages]);

  const availableGrades = useMemo(() => {
    if (!options.onlyWithCourses) {
      return allGrades.map(g => g.grade);
    }
    return allGrades.map(g => g.grade).filter(gNum => (counts[gNum] || 0) > 0);
  }, [allGrades, counts, options.onlyWithCourses]);

  const totalCoursesCount = useMemo(() => {
    return Object.values(counts).reduce((acc, curr) => acc + curr, 0);
  }, [counts]);

  const getTracksForGradeCallback = useCallback(
    (grade: number) => {
      return getSecondaryTracks(grade, country);
    },
    [country]
  );

  const formatGradeCallback = useCallback(
    (grade?: number | null, style: 'full' | 'short' | 'compact' = 'full') => {
      return formatGradeLabel(grade, country, style);
    },
    [country]
  );

  return {
    country,
    setCountry,
    stages,
    allGrades,
    counts,
    availableGrades,
    totalCoursesCount,
    isLoading,
    getTracksForGrade: getTracksForGradeCallback,
    formatGrade: formatGradeCallback
  };
}
