async function testCoursesApi() {
  try {
    const res = await fetch('http://localhost:3000/api/courses2');
    const data = await res.json();
    console.log(`[GET /api/courses2] Status: ${res.status}, Count: ${Array.isArray(data) ? data.length : typeof data}`);
    if (Array.isArray(data) && data.length > 0) {
      console.log('Sample course 0:', {
        title: data[0].title,
        filename: data[0].filename,
        subject_code: data[0].subject_code,
        units: data[0].units_count,
        lessons: data[0].lessons_count
      });
    }
  } catch (e: any) {
    console.log('Err:', e.message);
  }
}

testCoursesApi();
