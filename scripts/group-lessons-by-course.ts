import * as fs from 'fs';
import * as path from 'path';

interface FlatLesson {
  lesson_id: string;
  lesson_name: string;
  lesson_code: string;
  course_code: string;
  course_name: string;
  htmlfolder: string;
  lesson_html: string | null;
}

interface CourseGroup {
  course_code: string;
  course_name: string;
  htmlfolder: string;
  lessons_count: number;
  lessons: Array<{
    lesson_id: string;
    lesson_name: string;
    lesson_code: string;
    lesson_html: string | null;
  }>;
}

function groupLessonsByCourse() {
  const inputPath = path.resolve(process.cwd(), 'lessons_html_catalog.json');
  if (!fs.existsSync(inputPath)) {
    console.error(`Input file not found: ${inputPath}`);
    process.exit(1);
  }

  const rawData = fs.readFileSync(inputPath, 'utf-8');
  const lessons: FlatLesson[] = JSON.parse(rawData);

  console.log(`Loaded ${lessons.length} lessons from ${inputPath}`);

  // Group by course_code
  const groupMap = new Map<string, CourseGroup>();

  for (const item of lessons) {
    const code = item.course_code || 'unassigned';
    if (!groupMap.has(code)) {
      groupMap.set(code, {
        course_code: code,
        course_name: item.course_name || code,
        htmlfolder: item.htmlfolder || code,
        lessons_count: 0,
        lessons: []
      });
    }

    const group = groupMap.get(code)!;
    group.lessons.push({
      lesson_id: item.lesson_id,
      lesson_name: item.lesson_name,
      lesson_code: item.lesson_code,
      lesson_html: item.lesson_html
    });
    group.lessons_count = group.lessons.length;
  }

  // Convert to sorted array of courses
  const groupedList = Array.from(groupMap.values()).sort((a, b) => 
    a.course_code.localeCompare(b.course_code)
  );

  const outputPath = path.resolve(process.cwd(), 'lessons_by_course.json');
  fs.writeFileSync(outputPath, JSON.stringify(groupedList, null, 2), 'utf-8');

  console.log(`\nSuccessfully grouped into ${groupedList.length} distinct courses.`);
  console.log(`Saved output to: ${outputPath}`);

  console.log('\n--- Sample Course Group (First Item) ---');
  const sample = groupedList[0];
  console.log(JSON.stringify({
    ...sample,
    lessons: sample.lessons.slice(0, 3), // Show first 3 lessons
    _note: `...and ${sample.lessons.length - 3} more lessons in this course`
  }, null, 2));
}

groupLessonsByCourse();
