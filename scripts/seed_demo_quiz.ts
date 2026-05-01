import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function seed() {
  console.log('Seeding demo quiz...');
  
  // Create a tenant
  const { data: tenant, error: tenantErr } = await supabase.from('tenants').insert({ name: 'Demo Tenant', slug: `demo-${Date.now()}` }).select().single();
  if (tenantErr) { console.error('Tenant error:', tenantErr); }
  const tenantId = tenant?.id;

  // Create a course
  const { data: course, error: courseErr } = await supabase.from('courses').insert({
    tenant_id: tenantId,
    title: 'Demo Quiz Course',
    description: 'Course to demonstrate the new quiz types',
    slug: `demo-course-${Date.now()}`
  }).select().single();
  
  if (courseErr) {
    console.error('Course creation error:', courseErr);
    return;
  }
  
  const courseId = course.id;

  // Create a module
  const { data: moduleData, error: moduleErr } = await supabase.from('modules').insert({
    course_id: courseId,
    title: 'Demo Module',
    order_index: 0
  }).select().single();
  
  if (moduleErr) { console.error('Module err:', moduleErr); return; }

  // Create a lesson
  const { data: lesson, error: lessonErr } = await supabase.from('lessons').insert({
    module_id: moduleData.id,
    title: 'Demo Lesson with Quiz',
    order_index: 0
  }).select().single();

  if (lessonErr) { console.error('Lesson err:', lessonErr); return; }

  const lessonId = lesson.id;
  console.log(`Created course: ${courseId}, lesson: ${lessonId}`);

  // Create quiz
  const { data: quiz, error: quizError } = await supabase.from('quizzes').insert({
    target_id: lessonId,
    target_type: 'lesson',
    title: 'Demo Comprehensive Quiz',
    passing_score: 70
  }).select().single();

  if (quizError) {
    console.error('Error creating quiz:', quizError);
    return;
  }
  
  const quizId = quiz.id;
  console.log('Quiz created:', quizId);

  // Add questions
  const questionsToInsert = [
    {
      quiz_id: quizId,
      question_text: 'What is 2 + 2?',
      question_type: 'multiple_choice',
      options: ['3', '4', '5', '6'],
      correct_answer: '4',
      explanation: 'Basic math: two plus two equals four.',
      points: 10
    },
    {
      quiz_id: quizId,
      question_text: 'The sky is generally blue during a clear day.',
      question_type: 'true_false',
      options: ['True', 'False'],
      correct_answer: 'True',
      explanation: 'Rayleigh scattering makes the sky appear blue.',
      points: 10
    },
    {
      quiz_id: quizId,
      question_text: 'Match the countries to their capitals.',
      question_type: 'matching',
      options: ['France::Paris', 'Japan::Tokyo', 'Italy::Rome'],
      correct_answer: 'matching',
      explanation: 'Review world capitals.',
      points: 20
    },
    {
      quiz_id: quizId,
      question_text: 'The chemical formula for water is [blank] and for carbon dioxide is [blank].',
      question_type: 'fill_in_the_blank',
      options: ['H2O', 'CO2'],
      correct_answer: 'fill_in_the_blank',
      explanation: 'H2O stands for water, CO2 stands for carbon dioxide.',
      points: 20
    },
    {
      quiz_id: quizId,
      question_text: 'The [blank] jumps over the lazy [blank].',
      question_type: 'drag_text',
      options: ['quick', 'brown', 'fox', 'dog', 'cat', 'jumps'],
      correct_answer: JSON.stringify(['fox', 'dog']),
      explanation: 'The quick brown fox jumps over the lazy dog.',
      points: 20
    },
    {
      quiz_id: quizId,
      question_text: 'What is the largest planet in our solar system?',
      question_type: 'short_answer',
      options: [],
      correct_answer: 'Jupiter',
      explanation: 'Jupiter is the largest gas giant in the Solar System.',
      points: 10
    },
    {
      quiz_id: quizId,
      question_text: 'Explain the theory of relativity in simple terms.',
      question_type: 'long_answer',
      options: [],
      correct_answer: '',
      explanation: 'This is subjectively graded.',
      points: 10
    }
  ];

  const { error: insError } = await supabase.from('questions').insert(questionsToInsert);
  
  if (insError) {
    console.error('Error inserting questions:', insError);
  } else {
    console.log('Successfully inserted all demo questions! Please navigate to that lesson to see the quiz.');
    console.log(`Course UUID: ${courseId}`);
    console.log(`Lesson UUID: ${lessonId}`);
  }
}

seed();
