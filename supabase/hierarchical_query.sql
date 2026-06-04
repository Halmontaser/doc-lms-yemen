-- ============================================================================
-- HIERARCHICAL GRAPH QUERY: Course → SubCourses → Modules → Lessons → Embeds
-- ============================================================================
-- Fetches the full content tree for all courses in a tenant, keeping only
-- essential fields (no metadata JSONB blobs) and filtering activities to
-- the "embed" (HTML iframe) type only.
--
-- Output shape (nested JSON):
--   [{ id, title, slug, grade, subject, sub_courses: [
--       { id, title, slug, order_index, modules: [
--           { id, title, slug, order_index, lessons: [
--               { id, title, slug, order_index, embeds: [
--                   { id, title, data }
--               ] }
--           ] }
--       ] }
--   ] }]
-- ============================================================================

SELECT 
  json_agg(
    json_build_object(
      'id', c.id,
      'title', c.title,
      'slug', c.slug,
      'grade', c.grade,
      'subject', c.subject,
      'status', c.status,
      'sub_courses', COALESCE(sc.sub_courses_json, '[]'::json)
    )
    ORDER BY c.created_at
  ) AS courses
FROM courses c
LEFT JOIN LATERAL (
  SELECT json_agg(
    json_build_object(
      'id', sc.id,
      'title', sc.title,
      'slug', sc.slug,
      'order_index', sc.order_index,
      'modules', COALESCE(m.modules_json, '[]'::json)
    )
    ORDER BY sc.order_index
  ) AS sub_courses_json
  FROM sub_courses sc
  LEFT JOIN LATERAL (
    SELECT json_agg(
      json_build_object(
        'id', mod.id,
        'title', mod.title,
        'slug', mod.slug,
        'order_index', mod.order_index,
        'lessons', COALESCE(l.lessons_json, '[]'::json)
      )
      ORDER BY mod.order_index
    ) AS modules_json
    FROM modules mod
    LEFT JOIN LATERAL (
      SELECT json_agg(
        json_build_object(
          'id', les.id,
          'title', les.title,
          'slug', les.slug,
          'order_index', les.order_index,
          'embeds', COALESCE(a.embeds_json, '[]'::json)
        )
        ORDER BY les.order_index
      ) AS lessons_json
      FROM lessons les
      LEFT JOIN LATERAL (
        SELECT json_agg(
          json_build_object(
            'id', act.id,
            'title', act.title,
            'data', act.data
          )
          ORDER BY act.order_index
        ) AS embeds_json
        FROM activities act
        INNER JOIN activity_types at ON at.id = act.type_id
        WHERE act.parent_type = 'lesson'
          AND act.parent_id = les.id
          AND at.name = 'embed'
      ) a ON true
      WHERE les.module_id = mod.id
    ) l ON true
    WHERE mod.sub_course_id = sc.id
  ) m ON true
  WHERE sc.course_id = c.id
) sc ON true
WHERE c.tenant_id = :tenant_id          -- ← replace with actual tenant UUID
  AND c.status <> 'inactive'
;


-- ============================================================================
-- SINGLE-COURSE VARIANT (by slug)
-- ============================================================================

SELECT 
  json_build_object(
    'id', c.id,
    'title', c.title,
    'slug', c.slug,
    'grade', c.grade,
    'subject', c.subject,
    'status', c.status,
    'sub_courses', COALESCE(sc.sub_courses_json, '[]'::json)
  ) AS course
FROM courses c
LEFT JOIN LATERAL (
  SELECT json_agg(
    json_build_object(
      'id', sc.id,
      'title', sc.title,
      'slug', sc.slug,
      'order_index', sc.order_index,
      'modules', COALESCE(m.modules_json, '[]'::json)
    )
    ORDER BY sc.order_index
  ) AS sub_courses_json
  FROM sub_courses sc
  LEFT JOIN LATERAL (
    SELECT json_agg(
      json_build_object(
        'id', mod.id,
        'title', mod.title,
        'slug', mod.slug,
        'order_index', mod.order_index,
        'lessons', COALESCE(l.lessons_json, '[]'::json)
      )
      ORDER BY mod.order_index
    ) AS modules_json
    FROM modules mod
    LEFT JOIN LATERAL (
      SELECT json_agg(
        json_build_object(
          'id', les.id,
          'title', les.title,
          'slug', les.slug,
          'order_index', les.order_index,
          'embeds', COALESCE(a.embeds_json, '[]'::json)
        )
        ORDER BY les.order_index
      ) AS lessons_json
      FROM lessons les
      LEFT JOIN LATERAL (
        SELECT json_agg(
          json_build_object(
            'id', act.id,
            'title', act.title,
            'data', act.data
          )
          ORDER BY act.order_index
        ) AS embeds_json
        FROM activities act
        INNER JOIN activity_types at ON at.id = act.type_id
        WHERE act.parent_type = 'lesson'
          AND act.parent_id = les.id
          AND at.name = 'embed'
      ) a ON true
      WHERE les.module_id = mod.id
    ) l ON true
    WHERE mod.sub_course_id = sc.id
  ) m ON true
  WHERE sc.course_id = c.id
) sc ON true
WHERE c.slug = :course_slug              -- ← replace with course slug
  AND c.tenant_id = :tenant_id;          -- ← replace with actual tenant UUID


-- ============================================================================
-- FLAT EXPORT: All embed activities with their full hierarchy path (CSV-friendly)
-- ============================================================================

SELECT 
  c.id      AS course_id,
  c.title   AS course_title,
  c.slug    AS course_slug,
  sc.id     AS sub_course_id,
  sc.title  AS sub_course_title,
  sc.slug   AS sub_course_slug,
  mod.id    AS module_id,
  mod.title AS module_title,
  mod.slug  AS module_slug,
  les.id    AS lesson_id,
  les.title AS lesson_title,
  les.slug  AS lesson_slug,
  act.id    AS embed_activity_id,
  act.title AS embed_title,
  act.data  AS embed_data
FROM courses c
JOIN sub_courses sc ON sc.course_id = c.id
JOIN modules mod ON mod.sub_course_id = sc.id
JOIN lessons les ON les.module_id = mod.id
JOIN activities act ON act.parent_type = 'lesson' AND act.parent_id = les.id
JOIN activity_types at ON at.id = act.type_id AND at.name = 'embed'
WHERE c.tenant_id = :tenant_id            -- ← replace with actual tenant UUID
  AND c.status <> 'inactive'
ORDER BY c.created_at, sc.order_index, mod.order_index, les.order_index, act.order_index;
