import fs from 'fs';
import { parse } from 'csv-parse/sync';

const allQuestions = [
  ...parse(fs.readFileSync('questions_with_details.csv', 'utf-8'), { columns: true, skip_empty_lines: true }),
  ...parse(fs.readFileSync('questions_with_details_lesson.csv', 'utf-8'), { columns: true, skip_empty_lines: true })
];

const firstNonEmptyOpts = allQuestions.find((q: any) => q.options && q.options !== '[]' && q.options.length > 2) as any;
console.log('Sample options:', firstNonEmptyOpts?.options || 'No non-empty options found');
console.log('Sample answer:', firstNonEmptyOpts?.answer);
