-- Population script generated from sub_courses metadata

BEGIN;

-- Modules
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('bffc8f0c-3402-464d-aa3f-851cab8e5f74', 'c91f1b30-f62a-4fb0-bb78-864faa03986f', 'a60035f2-78a5-4aeb-bc80-f730663d20d9', 'الوحدة 1', 'ar9p1u1', 0, '{"uterm":null,"end_page":1,"exercises":[],"unit_code":"u1","unit_name":"الوحدة 1","start_page":1,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('e5cc1b57-08be-4683-8a6a-238dec614880', 'dd4f3d30-af94-482f-b864-6b0610446fd4', 'b2250b0f-7613-4805-9259-667a0bc841a6', 'الوحدة الثالثة عشرة: الهوية الإيمانية', 'ara8p2u13', 0, '{"uterm":null,"end_page":22,"exercises":[],"unit_code":"u13","unit_name":"الوحدة الثالثة عشرة: الهوية الإيمانية","start_page":8,"assessments":[{"end_page":22,"start_page":22,"assessment_name":"تقويم الوحدة الثالثة عشرة"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('0d2e5a24-df97-4bb6-9892-e4380c33a4a2', 'c65e8dd6-f038-42cc-a3a2-29277fa7b3e6', 'ee73e307-906a-4ef8-9678-ba398051dfe2', 'الوحدة الأولى : مظاهر الحياة', 'bioearth10u1', 0, '{"uterm":null,"end_page":38,"exercises":[],"unit_code":"u1","unit_name":"الوحدة الأولى : مظاهر الحياة","start_page":9,"assessments":[{"end_page":38,"start_page":38,"assessment_name":"تقويم الوحدة"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('ba1c5c43-bd66-4111-9854-85fd82e2ad3f', '04e6def3-4f97-462c-9c97-8ec277901ff1', '26d465c2-6850-4a83-adc7-baf07c4075f4', 'الوحدة الثانية : لمحة تاريخية عن تطور مفهوم الذرة', 'chem10u2', 0, '{"uterm":null,"end_page":45,"exercises":[],"unit_code":"u2","unit_name":"الوحدة الثانية : لمحة تاريخية عن تطور مفهوم الذرة","start_page":32,"assessments":[{"end_page":45,"start_page":45,"assessment_name":"تقويم الوحدة"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('172ff5d7-27c5-4c19-bf4b-5d0e5ea4229d', 'dd4f3d30-af94-482f-b864-6b0610446fd4', '8ab6bc30-a972-48cc-a058-e9bfcc7b1222', 'الوَحْدَةُ الأُولَى: قَضَايَا إِيمَانِيَّةُ', 'ar8p1u1', 0, '{"uterm":null,"end_page":18,"exercises":[],"unit_code":"u1","unit_name":"الوَحْدَةُ الأُولَى: قَضَايَا إِيمَانِيَّةُ","start_page":13,"assessments":[{"end_page":18,"start_page":18,"assessment_name":"تَقْوِيمُ الوَحْدَةُ الأُولَى"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('ae1ebe34-d9ba-43e1-b3d1-545ed0ee5437', '96f80916-ca86-4ece-92b4-05ac1bbb7810', '31a22951-13cf-4abf-812f-2d124b7a6294', 'الوحدة الأولى : انقسام الخلية', 'bioearth11u1', 0, '{"uterm":null,"end_page":22,"exercises":[],"unit_code":"u1","unit_name":"الوحدة الأولى : انقسام الخلية","start_page":8,"assessments":[{"end_page":22,"start_page":22,"assessment_name":"تقويم الوحدة"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('c6be029e-457a-4703-aa46-e75aa3c10e3a', '553f59b3-45e6-4b2e-8b7d-53f522576b8d', '589f913d-3958-4e31-b71b-30e85178e0b4', 'المحتويات', 'sira12p1u1', 0, '{"uterm":null,"end_page":82,"exercises":[],"unit_code":"u1","unit_name":"المحتويات","start_page":8,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('073b0be3-0329-4ec7-b31c-2c291d4ca8c6', 'eee61fba-e408-4c36-868a-ec5991306b04', '0ba2e94e-ba00-4f8c-9c77-4e1ccba3679d', 'الوحدة الأولى: الجهاز العصبي', 'bioearth12u1', 0, '{"uterm":null,"end_page":38,"exercises":[],"unit_code":"u1","unit_name":"الوحدة الأولى: الجهاز العصبي","start_page":9,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('065a0d27-a190-4697-9e7d-bcd630f69c26', '36ea166b-dd25-477d-aac6-8c7af849c476', '1051c224-e194-43be-b3fa-67e0fcb227dd', 'الفصل الدراسي الأول', 'adab11u1', 0, '{"uterm":1,"end_page":58,"exercises":[],"unit_code":"u1","unit_name":"الفصل الدراسي الأول","start_page":10,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('db5ef960-a2e2-4a00-a610-f6de791b1023', '36ea166b-dd25-477d-aac6-8c7af849c476', '1051c224-e194-43be-b3fa-67e0fcb227dd', 'الفصل الدراسي الثاني', 'adab11u2', 1, '{"uterm":2,"end_page":118,"exercises":[],"unit_code":"u2","unit_name":"الفصل الدراسي الثاني","start_page":59,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('dc524b08-213e-427b-8603-77f8f48290cd', '3024a393-b55c-4b50-a65b-deadc88f9e3f', '866b14b9-c625-4d4a-8a18-641f598a95a2', 'الوحدة الأولى : عناصر المجموعة الرئيسة الثالثة', 'chem11u1', 0, '{"unit_code":"u1","unit_name":"الوحدة الأولى : عناصر المجموعة الرئيسة الثالثة"}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('e2b1e57d-90e9-4599-b66f-9e7f67ef4f1f', '9184e95d-b012-4018-bf9d-696b01d96882', '77095d05-d847-4da7-a715-14762b997670', 'الفصل الدراسي الأول', 'adab10u1', 0, '{"uterm":1,"end_page":61,"exercises":[],"unit_code":"u1","unit_name":"الفصل الدراسي الأول","start_page":11,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('6fd98079-c0db-4839-99c4-a8107658d050', '9184e95d-b012-4018-bf9d-696b01d96882', '77095d05-d847-4da7-a715-14762b997670', 'الفصل الدراسي الثاني', 'adab10u2', 1, '{"uterm":2,"end_page":131,"exercises":[],"unit_code":"u2","unit_name":"الفصل الدراسي الثاني","start_page":68,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('ba06edfb-3f65-42c9-ae64-fa9afc7f6292', '566f79cb-dd85-49d4-9a24-da6e0372547b', '8a5ef152-a20a-4985-a0d5-8ab31980c947', 'الوحدة الأولى: القرآن كتاب هداية', 'ara7p1u1', 0, '{"uterm":null,"end_page":18,"exercises":[],"unit_code":"u1","unit_name":"الوحدة الأولى: القرآن كتاب هداية","start_page":8,"assessments":[{"end_page":18,"start_page":18,"assessment_name":"تقويم الوحدة الأولى"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('ba5089f1-5f54-4601-8cb0-53e46be16b18', '4b8ffc36-3071-40ab-b01f-fb6b0507d4c4', 'a9ea1039-9699-425c-89f6-20746890ebe8', 'المحتويات', 'adab12p1u1', 0, '{"uterm":null,"end_page":125,"exercises":[],"unit_code":"u1","unit_name":"المحتويات","start_page":9,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('bea5edf0-9143-4e75-b0ac-28bdb5d6d2d2', '248704b6-36d3-4c48-8fd2-54780f5af68a', 'f5dc4afe-f431-4e85-b880-1a971b0b6375', 'الباب الأول : المجتمع اليمني ، وملامحة الاجتماعية والثقافية', 'soc10p1u1', 0, '{"uterm":null,"end_page":28,"exercises":[],"unit_code":"u1","unit_name":"الباب الأول : المجتمع اليمني ، وملامحة الاجتماعية والثقافية","start_page":7,"assessments":[{"end_page":10,"start_page":10,"assessment_name":"الفصل الأول: التقويم"},{"end_page":17,"start_page":17,"assessment_name":"الفصل الثاني: التقويم"},{"end_page":28,"start_page":28,"assessment_name":"الفصل الثالث: التقويم"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('66c119f6-1fd9-41a6-9dac-35f2fd70e1fb', '248704b6-36d3-4c48-8fd2-54780f5af68a', 'f5dc4afe-f431-4e85-b880-1a971b0b6375', 'الباب الثاني : الملامح الاقتصادية والسياسية للمجتمع اليمني', 'soc10p1u2', 1, '{"uterm":null,"end_page":54,"exercises":[],"unit_code":"u2","unit_name":"الباب الثاني : الملامح الاقتصادية والسياسية للمجتمع اليمني","start_page":29,"assessments":[{"end_page":41,"start_page":41,"assessment_name":"الفصل الأول: التقويم"},{"end_page":54,"start_page":54,"assessment_name":"الفصل الثاني: التقويم"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('2e51cd62-6bbd-4efa-9cb1-61347fea2a89', '424c2de3-8314-4c7b-9912-204f3473bb26', 'b7818244-a3c7-4caa-a3bd-2403648b4f89', 'الفصل الدراسي الأول', 'sira11u1', 0, '{"uterm":1,"end_page":53,"exercises":[],"unit_code":"u1","unit_name":"الفصل الدراسي الأول","start_page":9,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('deec21a6-0b75-4bf9-93ac-82b6a0009516', '424c2de3-8314-4c7b-9912-204f3473bb26', 'b7818244-a3c7-4caa-a3bd-2403648b4f89', 'الفصل الدراسي الثاني', 'sira11u2', 1, '{"uterm":2,"end_page":89,"exercises":[],"unit_code":"u2","unit_name":"الفصل الدراسي الثاني","start_page":54,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('038a5247-03f7-4c4e-842e-75d77c69acd4', '424c2de3-8314-4c7b-9912-204f3473bb26', '6fc2d967-93ba-4371-b3f1-f05797941aae', 'الجزء الثاني', 'sira11p2u1', 0, '{"uterm":null,"end_page":57,"exercises":[],"unit_code":"u1","unit_name":"الجزء الثاني","start_page":7,"assessments":[]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('5bea868b-4add-4c79-ad7c-63aaf57452e1', '566f79cb-dd85-49d4-9a24-da6e0372547b', '05ded2af-937a-4ff7-8aa8-ac089c2ccf9b', 'الْوَحْدَةُ الثَّالِثَةَ عَشْرَةَ: الْهُوِيَّةُ الإِيمَانِيَّةُ', 'ar7p2u1', 0, '{"uterm":null,"end_page":23,"exercises":[],"unit_code":"u1","unit_name":"الْوَحْدَةُ الثَّالِثَةَ عَشْرَةَ: الْهُوِيَّةُ الإِيمَانِيَّةُ","start_page":9,"assessments":[{"end_page":23,"start_page":23,"assessment_name":"تقويمُ الْوَحْدَةِ الثَّالِثَةَ عَشْرَةَ"}]}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;

-- Lessons
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس 1', 'ar9p1u1l1', 0, '{"end_page":1,"html_path":"9th\\ara9\\clean\\ar9u1l1.html","start_page":1,"lesson_code":"u1l1","lesson_name":"الدرس 1"}'
FROM modules WHERE slug = 'ar9p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس 2', 'ar9p1u1l2', 1, '{"end_page":1,"html_path":"9th\\ara9\\clean\\ar9u1l2.html","start_page":1,"lesson_code":"u1l2","lesson_name":"الدرس 2"}'
FROM modules WHERE slug = 'ar9p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس 3', 'ar9p1u1l3', 2, '{"end_page":1,"html_path":"9th\\ara9\\clean\\ar9u1l3.html","start_page":1,"lesson_code":"u1l3","lesson_name":"الدرس 3"}'
FROM modules WHERE slug = 'ar9p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المتقون (نصوص)', 'ara8p2u13l1', 0, '{"end_page":13,"start_page":8,"lesson_code":"u13l1","lesson_name":"المتقون (نصوص)"}'
FROM modules WHERE slug = 'ara8p2u13'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النحو (النعت)', 'ara8p2u13l2', 1, '{"end_page":17,"start_page":14,"lesson_code":"u13l2","lesson_name":"النحو (النعت)"}'
FROM modules WHERE slug = 'ara8p2u13'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الإملاء (التنوين)', 'ara8p2u13l3', 2, '{"end_page":21,"start_page":18,"lesson_code":"u13l3","lesson_name":"الإملاء (التنوين)"}'
FROM modules WHERE slug = 'ara8p2u13'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مظاهر الحياة', 'bioearth10u1l1', 0, '{"end_page":12,"html_path":"10th\\biology_10th\\clean\\bioearth10u1l1.html","start_page":9,"lesson_code":"u1l1","lesson_name":"مظاهر الحياة"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مظاهر الحياة عند الكائن الحي', 'bioearth10u1l2', 1, '{"end_page":16,"html_path":"10th\\biology_10th\\clean\\bioearth10u1l2.html","start_page":13,"lesson_code":"u1l2","lesson_name":"مظاهر الحياة عند الكائن الحي"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الخلية', 'bioearth10u1l3', 2, '{"end_page":17,"html_path":"10th\\biology_10th\\clean\\bioearth10u1l3.html","start_page":17,"lesson_code":"u1l3","lesson_name":"الخلية"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النظرية الخلوية الحديثة', 'bioearth10u1l4', 3, '{"end_page":18,"html_path":"10th\\biology_10th\\clean\\bioearth10u1l4.html","start_page":18,"lesson_code":"u1l4","lesson_name":"النظرية الخلوية الحديثة"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'أنواع الخلايا', 'bioearth10u1l5', 4, '{"end_page":21,"start_page":19,"lesson_code":"u1l5","lesson_name":"أنواع الخلايا"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'تركيب الخلايا', 'bioearth10u1l6', 5, '{"end_page":22,"start_page":22,"lesson_code":"u1l6","lesson_name":"تركيب الخلايا"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الغشاء الخلوي', 'bioearth10u1l7', 6, '{"end_page":26,"start_page":23,"lesson_code":"u1l7","lesson_name":"الغشاء الخلوي"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'السيتوبلازم', 'bioearth10u1l8', 7, '{"end_page":32,"start_page":27,"lesson_code":"u1l8","lesson_name":"السيتوبلازم"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النواة', 'bioearth10u1l9', 8, '{"end_page":37,"start_page":33,"lesson_code":"u1l9","lesson_name":"النواة"}'
FROM modules WHERE slug = 'bioearth10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'تطور مفهوم الذرة', 'chem10u2l1', 0, '{"end_page":34,"html_path":"10th\\chemistry_10th\\clean\\chem10u2l1.html","start_page":32,"lesson_code":"u2l1","lesson_name":"تطور مفهوم الذرة"}'
FROM modules WHERE slug = 'chem10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'خواص أشعة المهبط', 'chem10u2l2', 1, '{"end_page":38,"html_path":"10th\\chemistry_10th\\clean\\chem10u2l2.html","start_page":35,"lesson_code":"u2l2","lesson_name":"خواص أشعة المهبط"}'
FROM modules WHERE slug = 'chem10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'خواص أشعة القناة', 'chem10u2l3', 2, '{"end_page":44,"html_path":"10th\\chemistry_10th\\clean\\chem10u2l3.html","start_page":39,"lesson_code":"u2l3","lesson_name":"خواص أشعة القناة"}'
FROM modules WHERE slug = 'chem10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'القُرْآنُ كِتَابُ هِدَايَةٍ (نُصُوصُ)', 'ar8p1u1l1', 0, '{"end_page":14,"start_page":13,"lesson_code":"u1l1","lesson_name":"القُرْآنُ كِتَابُ هِدَايَةٍ (نُصُوصُ)"}'
FROM modules WHERE slug = 'ar8p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النَّحْوُ (تَطْبِيقَاتٌ عَلَى مَا سَبَقَ دِرَاسَتُهُ)', 'ar8p1u1l2', 1, '{"end_page":17,"start_page":15,"lesson_code":"u1l2","lesson_name":"النَّحْوُ (تَطْبِيقَاتٌ عَلَى مَا سَبَقَ دِرَاسَتُهُ)"}'
FROM modules WHERE slug = 'ar8p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الإِمْلَاءُ (التَّطْبِيقَاتُ الإِمْلَائِيَّةُ عَلَى مَا سَبَقَ دِرَاسَتُهُ)', 'ar8p1u1l3', 2, '{"end_page":17,"start_page":18,"lesson_code":"u1l3","lesson_name":"الإِمْلَاءُ (التَّطْبِيقَاتُ الإِمْلَائِيَّةُ عَلَى مَا سَبَقَ دِرَاسَتُهُ)"}'
FROM modules WHERE slug = 'ar8p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مبادئ انقسام الخلية', 'bioearth11u1l1', 0, '{"end_page":9,"html_path":"11th\\biology_11th\\clean\\bioearth11u1l1.html","start_page":9,"lesson_code":"u1l1","lesson_name":"مبادئ انقسام الخلية"}'
FROM modules WHERE slug = 'bioearth11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'دورة الخلية', 'bioearth11u1l2', 1, '{"end_page":12,"html_path":"11th\\biology_11th\\clean\\bioearth11u1l2.html","start_page":10,"lesson_code":"u1l2","lesson_name":"دورة الخلية"}'
FROM modules WHERE slug = 'bioearth11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الانقسام المتساوي', 'bioearth11u1l3', 2, '{"end_page":14,"html_path":"11th\\biology_11th\\clean\\bioearth11u1l3.html","start_page":13,"lesson_code":"u1l3","lesson_name":"الانقسام المتساوي"}'
FROM modules WHERE slug = 'bioearth11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأورام', 'bioearth11u1l4', 3, '{"end_page":16,"html_path":"11th\\biology_11th\\clean\\bioearth11u1l4.html","start_page":15,"lesson_code":"u1l4","lesson_name":"الأورام"}'
FROM modules WHERE slug = 'bioearth11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الانقسام المنصف ( الاختزال )', 'bioearth11u1l5', 4, '{"end_page":19,"html_path":"11th\\biology_11th\\clean\\bioearth11u1l5.html","start_page":17,"lesson_code":"u1l5","lesson_name":"الانقسام المنصف ( الاختزال )"}'
FROM modules WHERE slug = 'bioearth11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مقارنة الانقسام المتساوي والمنصف', 'bioearth11u1l6', 5, '{"end_page":21,"start_page":20,"lesson_code":"u1l6","lesson_name":"مقارنة الانقسام المتساوي والمنصف"}'
FROM modules WHERE slug = 'bioearth11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الأول: الرسول القائد', 'sira12p1u1l1', 0, '{"end_page":15,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l1.html","start_page":8,"lesson_code":"u1l1","lesson_name":"الدرس الأول: الرسول القائد"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الثاني: صلح الحديبية', 'sira12p1u1l2', 1, '{"end_page":20,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l2.html","start_page":16,"lesson_code":"u1l2","lesson_name":"الدرس الثاني: صلح الحديبية"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الثالث: مكاتبات الرسول للملوك والأمراء', 'sira12p1u1l3', 2, '{"end_page":26,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l3.html","start_page":21,"lesson_code":"u1l3","lesson_name":"الدرس الثالث: مكاتبات الرسول للملوك والأمراء"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الرابع: غزوة خيبر', 'sira12p1u1l4', 3, '{"end_page":33,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l4.html","start_page":27,"lesson_code":"u1l4","lesson_name":"الدرس الرابع: غزوة خيبر"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الخامس: غزوة مؤتة', 'sira12p1u1l5', 4, '{"end_page":41,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l5.html","start_page":34,"lesson_code":"u1l5","lesson_name":"الدرس الخامس: غزوة مؤتة"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس السادس: فتح مكة', 'sira12p1u1l6', 5, '{"end_page":48,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l6.html","start_page":42,"lesson_code":"u1l6","lesson_name":"الدرس السادس: فتح مكة"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس السابع: غزوة حنين', 'sira12p1u1l7', 6, '{"end_page":56,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l7.html","start_page":49,"lesson_code":"u1l7","lesson_name":"الدرس السابع: غزوة حنين"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الثامن: غزوة تبوك', 'sira12p1u1l8', 7, '{"end_page":65,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l8.html","start_page":57,"lesson_code":"u1l8","lesson_name":"الدرس الثامن: غزوة تبوك"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس التاسع: عام الوفود وإعلان البراءة', 'sira12p1u1l9', 8, '{"end_page":71,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l9.html","start_page":66,"lesson_code":"u1l9","lesson_name":"الدرس التاسع: عام الوفود وإعلان البراءة"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس العاشر: إسلام أهل اليمن', 'sira12p1u1l10', 9, '{"end_page":76,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l10.html","start_page":72,"lesson_code":"u1l10","lesson_name":"الدرس العاشر: إسلام أهل اليمن"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الحادي عشر: حجة الوداع', 'sira12p1u1l11', 10, '{"end_page":81,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l11.html","start_page":77,"lesson_code":"u1l11","lesson_name":"الدرس الحادي عشر: حجة الوداع"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الدرس الثاني عشر: أعمال النبي بعد حجة الوداع ووفاته', 'sira12p1u1l12', 11, '{"end_page":82,"html_path":"12th\\al_sira_12th\\clean\\sira12u1l12.html","start_page":82,"lesson_code":"u1l12","lesson_name":"الدرس الثاني عشر: أعمال النبي بعد حجة الوداع ووفاته"}'
FROM modules WHERE slug = 'sira12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الجهاز العصبي في الكائن الحي', 'bioearth12u1l1', 0, '{"end_page":13,"html_path":"12th\\biology_12th\\clean\\bioearth12u1l1.html","start_page":9,"lesson_code":"u1l1","lesson_name":"الجهاز العصبي في الكائن الحي"}'
FROM modules WHERE slug = 'bioearth12u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'انواع الألياف العصبية', 'bioearth12u1l2', 1, '{"end_page":19,"html_path":"12th\\biology_12th\\clean\\bioearth12u1l2.html","start_page":14,"lesson_code":"u1l2","lesson_name":"انواع الألياف العصبية"}'
FROM modules WHERE slug = 'bioearth12u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'اجزاء الجهاز العصبي في الانسان', 'bioearth12u1l3', 2, '{"end_page":25,"html_path":"12th\\biology_12th\\clean\\bioearth12u1l3.html","start_page":20,"lesson_code":"u1l3","lesson_name":"اجزاء الجهاز العصبي في الانسان"}'
FROM modules WHERE slug = 'bioearth12u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأدب في العصر العباسي الأول 132 - 334هـ', 'adab11u1l1', 0, '{"end_page":14,"start_page":10,"lesson_code":"u1l1","lesson_name":"الأدب في العصر العباسي الأول 132 - 334هـ"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مدارس آيات', 'adab11u1l2', 1, '{"end_page":21,"start_page":15,"lesson_code":"u1l2","lesson_name":"مدارس آيات"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'فتح عمورية', 'adab11u1l3', 2, '{"end_page":29,"start_page":22,"lesson_code":"u1l3","lesson_name":"فتح عمورية"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النثر في العصر العباسي الأول', 'adab11u1l4', 3, '{"end_page":32,"start_page":30,"lesson_code":"u1l4","lesson_name":"النثر في العصر العباسي الأول"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'علم العروض', 'adab11u1l5', 4, '{"end_page":39,"start_page":33,"lesson_code":"u1l5","lesson_name":"علم العروض"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مقدمة في علم المعاني', 'adab11u1l6', 5, '{"end_page":41,"start_page":40,"lesson_code":"u1l6","lesson_name":"مقدمة في علم المعاني"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأسلوب الخبري', 'adab11u1l7', 6, '{"end_page":44,"start_page":42,"lesson_code":"u1l7","lesson_name":"الأسلوب الخبري"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الإنشاء وأقسامه', 'adab11u1l8', 7, '{"end_page":49,"start_page":45,"lesson_code":"u1l8","lesson_name":"الإنشاء وأقسامه"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'أساليب الإنشاء الطلبي', 'adab11u1l9', 8, '{"end_page":58,"start_page":50,"lesson_code":"u1l9","lesson_name":"أساليب الإنشاء الطلبي"}'
FROM modules WHERE slug = 'adab11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأدب في العصر العباسي الثاني 334 - 656هـ', 'adab11u2l1', 0, '{"end_page":64,"start_page":59,"lesson_code":"u2l1","lesson_name":"الأدب في العصر العباسي الثاني 334 - 656هـ"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'عزم وانتصار', 'adab11u2l2', 1, '{"end_page":72,"start_page":65,"lesson_code":"u2l2","lesson_name":"عزم وانتصار"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'صبر وتضحية', 'adab11u2l3', 2, '{"end_page":79,"start_page":73,"lesson_code":"u2l3","lesson_name":"صبر وتضحية"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النثر في العصر العباسي الثاني', 'adab11u2l4', 3, '{"end_page":82,"start_page":80,"lesson_code":"u2l4","lesson_name":"النثر في العصر العباسي الثاني"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المقامة البغدادية', 'adab11u2l5', 4, '{"end_page":88,"start_page":83,"lesson_code":"u2l5","lesson_name":"المقامة البغدادية"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'العَصْرُ الأَنْدَلُسِي 92 - 897 هـ', 'adab11u2l6', 5, '{"end_page":94,"start_page":89,"lesson_code":"u2l6","lesson_name":"العَصْرُ الأَنْدَلُسِي 92 - 897 هـ"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'في رثاء الأندلس', 'adab11u2l7', 6, '{"end_page":100,"start_page":95,"lesson_code":"u2l7","lesson_name":"في رثاء الأندلس"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأدب اليمني في العصر الوسيط', 'adab11u2l8', 7, '{"end_page":108,"start_page":101,"lesson_code":"u2l8","lesson_name":"الأدب اليمني في العصر الوسيط"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'التقديم والتأخير', 'adab11u2l9', 8, '{"end_page":113,"start_page":109,"lesson_code":"u2l9","lesson_name":"التقديم والتأخير"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المساواة والإيجاز والإطناب', 'adab11u2l10', 9, '{"end_page":117,"start_page":114,"lesson_code":"u2l10","lesson_name":"المساواة والإيجاز والإطناب"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'أسلوب القصر', 'adab11u2l11', 10, '{"end_page":118,"start_page":118,"lesson_code":"u2l11","lesson_name":"أسلوب القصر"}'
FROM modules WHERE slug = 'adab11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'موقع عناصر المجموعة الرئيسة الثالثة في الجدول الدوري', 'chem11u1l1', 0, '{"html_path":"11th\\chemistry_11th\\clean\\chem11u1l1.html","lesson_code":"u1l1","lesson_name":"موقع عناصر المجموعة الرئيسة الثالثة في الجدول الدوري"}'
FROM modules WHERE slug = 'chem11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأدب في العصر الجاهلي', 'adab10u1l1', 0, '{"end_page":15,"start_page":11,"lesson_code":"u1l1","lesson_name":"الأدب في العصر الجاهلي"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المعلقات', 'adab10u1l2', 1, '{"end_page":19,"start_page":16,"lesson_code":"u1l2","lesson_name":"المعلقات"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'خصائص الشعر الجاهلي', 'adab10u1l3', 2, '{"end_page":21,"start_page":20,"lesson_code":"u1l3","lesson_name":"خصائص الشعر الجاهلي"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'خيل وليل', 'adab10u1l4', 3, '{"end_page":26,"start_page":22,"lesson_code":"u1l4","lesson_name":"خيل وليل"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'من لامية العرب', 'adab10u1l5', 4, '{"end_page":31,"start_page":27,"lesson_code":"u1l5","lesson_name":"من لامية العرب"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النثر في العصر الجاهلي', 'adab10u1l6', 5, '{"end_page":35,"start_page":32,"lesson_code":"u1l6","lesson_name":"النثر في العصر الجاهلي"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'علم البلاغة', 'adab10u1l7', 6, '{"end_page":38,"start_page":36,"lesson_code":"u1l7","lesson_name":"علم البلاغة"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'التشبيه', 'adab10u1l8', 7, '{"end_page":43,"start_page":39,"lesson_code":"u1l8","lesson_name":"التشبيه"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'التشبيه التمثيلي والتشبيه الضمني', 'adab10u1l9', 8, '{"end_page":47,"start_page":44,"lesson_code":"u1l9","lesson_name":"التشبيه التمثيلي والتشبيه الضمني"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الاستعارة التصريحية', 'adab10u1l10', 9, '{"end_page":50,"start_page":48,"lesson_code":"u1l10","lesson_name":"الاستعارة التصريحية"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الاستعارة المكنية', 'adab10u1l11', 10, '{"end_page":53,"start_page":51,"lesson_code":"u1l11","lesson_name":"الاستعارة المكنية"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المجاز المرسل', 'adab10u1l12', 11, '{"end_page":60,"start_page":54,"lesson_code":"u1l12","lesson_name":"المجاز المرسل"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الكناية', 'adab10u1l13', 12, '{"end_page":61,"start_page":61,"lesson_code":"u1l13","lesson_name":"الكناية"}'
FROM modules WHERE slug = 'adab10u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'عصر صدر الإسلام', 'adab10u2l1', 0, '{"end_page":72,"start_page":68,"lesson_code":"u2l1","lesson_name":"عصر صدر الإسلام"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'آيات من سورة التوبة', 'adab10u2l2', 1, '{"end_page":77,"start_page":73,"lesson_code":"u2l2","lesson_name":"آيات من سورة التوبة"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'أثر القرآن الكريم في اللغة والأدب', 'adab10u2l3', 2, '{"end_page":82,"start_page":78,"lesson_code":"u2l3","lesson_name":"أثر القرآن الكريم في اللغة والأدب"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'من البردة', 'adab10u2l4', 3, '{"end_page":88,"start_page":83,"lesson_code":"u2l4","lesson_name":"من البردة"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'من خطبة الوداع', 'adab10u2l5', 4, '{"end_page":92,"start_page":89,"lesson_code":"u2l5","lesson_name":"من خطبة الوداع"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'في الجهاد', 'adab10u2l6', 5, '{"end_page":97,"start_page":93,"lesson_code":"u2l6","lesson_name":"في الجهاد"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأدب في العصر الأموي', 'adab10u2l7', 6, '{"end_page":104,"start_page":98,"lesson_code":"u2l7","lesson_name":"الأدب في العصر الأموي"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النثر في العصر الأموي', 'adab10u2l8', 7, '{"end_page":108,"start_page":105,"lesson_code":"u2l8","lesson_name":"النثر في العصر الأموي"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'رثاء الذات', 'adab10u2l9', 8, '{"end_page":114,"start_page":109,"lesson_code":"u2l9","lesson_name":"رثاء الذات"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'السجع', 'adab10u2l10', 9, '{"end_page":117,"start_page":115,"lesson_code":"u2l10","lesson_name":"السجع"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الجناس', 'adab10u2l11', 10, '{"end_page":122,"start_page":118,"lesson_code":"u2l11","lesson_name":"الجناس"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الطباق', 'adab10u2l12', 11, '{"end_page":126,"start_page":123,"lesson_code":"u2l12","lesson_name":"الطباق"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المقابلة', 'adab10u2l13', 12, '{"end_page":130,"start_page":127,"lesson_code":"u2l13","lesson_name":"المقابلة"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'التورية', 'adab10u2l14', 13, '{"end_page":131,"start_page":131,"lesson_code":"u2l14","lesson_name":"التورية"}'
FROM modules WHERE slug = 'adab10u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'وصايا قرآنية (نصوص)', 'ara7p1u1l1', 0, '{"end_page":12,"start_page":9,"lesson_code":"u1l1","lesson_name":"وصايا قرآنية (نصوص)"}'
FROM modules WHERE slug = 'ara7p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النحو (الكلام)', 'ara7p1u1l2', 1, '{"end_page":15,"start_page":13,"lesson_code":"u1l2","lesson_name":"النحو (الكلام)"}'
FROM modules WHERE slug = 'ara7p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الإملاء (تطبيقات على ما سبقت دراسته)', 'ara7p1u1l3', 2, '{"end_page":17,"start_page":16,"lesson_code":"u1l3","lesson_name":"الإملاء (تطبيقات على ما سبقت دراسته)"}'
FROM modules WHERE slug = 'ara7p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأدب في العصرين المملوكي والعثماني', 'adab12p1u1l1', 0, '{"end_page":12,"start_page":9,"lesson_code":"u1l1","lesson_name":"الأدب في العصرين المملوكي والعثماني"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'وصف الربيع', 'adab12p1u1l2', 1, '{"end_page":17,"start_page":13,"lesson_code":"u1l2","lesson_name":"وصف الربيع"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأدب اليمني في العهد العثماني (945-1337هـ)', 'adab12p1u1l3', 2, '{"end_page":24,"start_page":18,"lesson_code":"u1l3","lesson_name":"الأدب اليمني في العهد العثماني (945-1337هـ)"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مدخل إلى الأدب في العصر الحديث', 'adab12p1u1l4', 3, '{"end_page":29,"start_page":25,"lesson_code":"u1l4","lesson_name":"مدخل إلى الأدب في العصر الحديث"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مدرسة الإحياء ( الكلاسيكية )', 'adab12p1u1l5', 4, '{"end_page":35,"start_page":30,"lesson_code":"u1l5","lesson_name":"مدرسة الإحياء ( الكلاسيكية )"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'دمع وشوق', 'adab12p1u1l6', 5, '{"end_page":42,"start_page":36,"lesson_code":"u1l6","lesson_name":"دمع وشوق"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الشَّهِيدِ عُمَر المُخْتَار', 'adab12p1u1l7', 6, '{"end_page":49,"start_page":43,"lesson_code":"u1l7","lesson_name":"الشَّهِيدِ عُمَر المُخْتَار"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'فداءً لمثواك', 'adab12p1u1l8', 7, '{"end_page":57,"start_page":50,"lesson_code":"u1l8","lesson_name":"فداءً لمثواك"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المدرسة الرومانسية', 'adab12p1u1l9', 8, '{"end_page":61,"start_page":58,"lesson_code":"u1l9","lesson_name":"المدرسة الرومانسية"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الأمل الجسور', 'adab12p1u1l10', 9, '{"end_page":67,"start_page":62,"lesson_code":"u1l10","lesson_name":"الأمل الجسور"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المدرسة الواقعية', 'adab12p1u1l11', 10, '{"end_page":70,"start_page":68,"lesson_code":"u1l11","lesson_name":"المدرسة الواقعية"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'كَفْرُ قَاسِمْ', 'adab12p1u1l12', 11, '{"end_page":78,"start_page":71,"lesson_code":"u1l12","lesson_name":"كَفْرُ قَاسِمْ"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'أدب الثورات العربية', 'adab12p1u1l13', 12, '{"end_page":84,"start_page":79,"lesson_code":"u1l13","lesson_name":"أدب الثورات العربية"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'أدب المقاومة والجهاد', 'adab12p1u1l14', 13, '{"end_page":92,"start_page":85,"lesson_code":"u1l14","lesson_name":"أدب المقاومة والجهاد"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الشعر اليمني والقضية الفلسطينية', 'adab12p1u1l15', 14, '{"end_page":97,"start_page":93,"lesson_code":"u1l15","lesson_name":"الشعر اليمني والقضية الفلسطينية"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'بشرى النبوة', 'adab12p1u1l16', 15, '{"end_page":105,"start_page":98,"lesson_code":"u1l16","lesson_name":"بشرى النبوة"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مقدمة عن النقد الأدبي', 'adab12p1u1l17', 16, '{"end_page":112,"start_page":106,"lesson_code":"u1l17","lesson_name":"مقدمة عن النقد الأدبي"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'التجربة الشعرية', 'adab12p1u1l18', 17, '{"end_page":118,"start_page":113,"lesson_code":"u1l18","lesson_name":"التجربة الشعرية"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'القصة', 'adab12p1u1l19', 18, '{"end_page":121,"start_page":119,"lesson_code":"u1l19","lesson_name":"القصة"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النص المسرحي', 'adab12p1u1l20', 19, '{"end_page":124,"start_page":122,"lesson_code":"u1l20","lesson_name":"النص المسرحي"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'المقالة', 'adab12p1u1l21', 20, '{"end_page":125,"start_page":125,"lesson_code":"u1l21","lesson_name":"المقالة"}'
FROM modules WHERE slug = 'adab12p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الأول: الملامح الاجتماعية للمجتمع اليمني - أولاً : التركيب السكاني للمجتمع اليمني', 'soc10p1u1l1', 0, '{"end_page":9,"start_page":8,"lesson_code":"u1l1","lesson_name":"الفصل الأول: الملامح الاجتماعية للمجتمع اليمني - أولاً : التركيب السكاني للمجتمع اليمني"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الأول: الملامح الاجتماعية للمجتمع اليمني - ثانياً : الأسرة في المجتمع اليمني', 'soc10p1u1l2', 1, '{"end_page":9,"start_page":10,"lesson_code":"u1l2","lesson_name":"الفصل الأول: الملامح الاجتماعية للمجتمع اليمني - ثانياً : الأسرة في المجتمع اليمني"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثاني: الملامح الثقافية للمجتمع اليمني - أولاً : التعليم', 'soc10p1u1l3', 2, '{"end_page":14,"start_page":12,"lesson_code":"u1l3","lesson_name":"الفصل الثاني: الملامح الثقافية للمجتمع اليمني - أولاً : التعليم"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثاني: الملامح الثقافية للمجتمع اليمني - ثانياً : الإعلام', 'soc10p1u1l4', 3, '{"end_page":16,"start_page":15,"lesson_code":"u1l4","lesson_name":"الفصل الثاني: الملامح الثقافية للمجتمع اليمني - ثانياً : الإعلام"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثالث: مشكلات المجتمع اليمني - أولاً : مشكلة البطالة', 'soc10p1u1l5', 4, '{"end_page":19,"start_page":18,"lesson_code":"u1l5","lesson_name":"الفصل الثالث: مشكلات المجتمع اليمني - أولاً : مشكلة البطالة"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثالث: مشكلات المجتمع اليمني - ثانياً : مشكلة الفقر', 'soc10p1u1l6', 5, '{"end_page":21,"start_page":20,"lesson_code":"u1l6","lesson_name":"الفصل الثالث: مشكلات المجتمع اليمني - ثانياً : مشكلة الفقر"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثالث: مشكلات المجتمع اليمني - ثالثاً : مشكلة عمالة الأطفال', 'soc10p1u1l7', 6, '{"end_page":23,"start_page":22,"lesson_code":"u1l7","lesson_name":"الفصل الثالث: مشكلات المجتمع اليمني - ثالثاً : مشكلة عمالة الأطفال"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثالث: مشكلات المجتمع اليمني - رابعاً : مشكلة وقت الفراغ', 'soc10p1u1l8', 7, '{"end_page":25,"start_page":24,"lesson_code":"u1l8","lesson_name":"الفصل الثالث: مشكلات المجتمع اليمني - رابعاً : مشكلة وقت الفراغ"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثالث: مشكلات المجتمع اليمني - خامساً : مشكلة استنزاف وتلوث المياه', 'soc10p1u1l9', 8, '{"end_page":27,"start_page":26,"lesson_code":"u1l9","lesson_name":"الفصل الثالث: مشكلات المجتمع اليمني - خامساً : مشكلة استنزاف وتلوث المياه"}'
FROM modules WHERE slug = 'soc10p1u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - أولاً : القطاع الزراعي', 'soc10p1u2l1', 0, '{"end_page":32,"start_page":30,"lesson_code":"u2l1","lesson_name":"الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - أولاً : القطاع الزراعي"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - ثانياً : القطاع الصناعي', 'soc10p1u2l2', 1, '{"end_page":34,"start_page":33,"lesson_code":"u2l2","lesson_name":"الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - ثانياً : القطاع الصناعي"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - ثالثاً : القطاع التجاري', 'soc10p1u2l3', 2, '{"end_page":37,"start_page":35,"lesson_code":"u2l3","lesson_name":"الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - ثالثاً : القطاع التجاري"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - رابعاً : قطاع الخدمات', 'soc10p1u2l4', 3, '{"end_page":40,"start_page":38,"lesson_code":"u2l4","lesson_name":"الفصل الأول: الملامح الاقتصادية للمجتمع اليمني - رابعاً : قطاع الخدمات"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثاني: الملامح السياسية للمجتمع اليمني - أولاً : الدولة ووظائفها', 'soc10p1u2l5', 4, '{"end_page":44,"start_page":43,"lesson_code":"u2l5","lesson_name":"الفصل الثاني: الملامح السياسية للمجتمع اليمني - أولاً : الدولة ووظائفها"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثاني: الملامح السياسية للمجتمع اليمني - ثانياً: التطور السياسي للمجتمع اليمني: الحركة الوطنية في المجتمع اليمني', 'soc10p1u2l6', 5, '{"end_page":46,"start_page":45,"lesson_code":"u2l6","lesson_name":"الفصل الثاني: الملامح السياسية للمجتمع اليمني - ثانياً: التطور السياسي للمجتمع اليمني: الحركة الوطنية في المجتمع اليمني"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثاني: الملامح السياسية للمجتمع اليمني - ثانياً: التطور السياسي للمجتمع اليمني: الديمقراطية والتعددية الحزبية في المجتمع اليمني', 'soc10p1u2l7', 6, '{"end_page":48,"start_page":47,"lesson_code":"u2l7","lesson_name":"الفصل الثاني: الملامح السياسية للمجتمع اليمني - ثانياً: التطور السياسي للمجتمع اليمني: الديمقراطية والتعددية الحزبية في المجتمع اليمني"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثاني: الملامح السياسية للمجتمع اليمني - ثالثاً : المجالس المحلية', 'soc10p1u2l8', 7, '{"end_page":51,"start_page":49,"lesson_code":"u2l8","lesson_name":"الفصل الثاني: الملامح السياسية للمجتمع اليمني - ثالثاً : المجالس المحلية"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الفصل الثاني: الملامح السياسية للمجتمع اليمني - رابعاً : السياسة الخارجية للجمهورية اليمنية', 'soc10p1u2l9', 8, '{"end_page":53,"start_page":52,"lesson_code":"u2l9","lesson_name":"الفصل الثاني: الملامح السياسية للمجتمع اليمني - رابعاً : السياسة الخارجية للجمهورية اليمنية"}'
FROM modules WHERE slug = 'soc10p1u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النبي صلى الله عليه وآله وسلم رحمة للعالمين', 'sira11u1l1', 0, '{"end_page":13,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u1l1.html","start_page":9,"lesson_code":"u1l1","lesson_name":"النبي صلى الله عليه وآله وسلم رحمة للعالمين"}'
FROM modules WHERE slug = 'sira11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'عوامل استبدال مجتمع يثرب بمجتمع مكة', 'sira11u1l2', 1, '{"end_page":22,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u1l2.html","start_page":14,"lesson_code":"u1l2","lesson_name":"عوامل استبدال مجتمع يثرب بمجتمع مكة"}'
FROM modules WHERE slug = 'sira11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الهجرة إلى المدينة', 'sira11u1l3', 2, '{"end_page":29,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u1l3.html","start_page":23,"lesson_code":"u1l3","lesson_name":"الهجرة إلى المدينة"}'
FROM modules WHERE slug = 'sira11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'البناء الديني والاجتماعي للمجتمع المسلم', 'sira11u1l4', 3, '{"end_page":35,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u1l4.html","start_page":30,"lesson_code":"u1l4","lesson_name":"البناء الديني والاجتماعي للمجتمع المسلم"}'
FROM modules WHERE slug = 'sira11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'البناء السياسي للمجتمع المسلم', 'sira11u1l5', 4, '{"end_page":40,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u1l5.html","start_page":36,"lesson_code":"u1l5","lesson_name":"البناء السياسي للمجتمع المسلم"}'
FROM modules WHERE slug = 'sira11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'البناء والإعداد الجهادي والعسكري', 'sira11u1l6', 5, '{"end_page":45,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u1l6.html","start_page":41,"lesson_code":"u1l6","lesson_name":"البناء والإعداد الجهادي والعسكري"}'
FROM modules WHERE slug = 'sira11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'السرايا والغزوات التمهيدية', 'sira11u1l7', 6, '{"end_page":53,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u1l7.html","start_page":46,"lesson_code":"u1l7","lesson_name":"السرايا والغزوات التمهيدية"}'
FROM modules WHERE slug = 'sira11u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'معركة بدر الكبرى (?)', 'sira11u2l1', 0, '{"end_page":58,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u2l1.html","start_page":54,"lesson_code":"u2l1","lesson_name":"معركة بدر الكبرى (?)"}'
FROM modules WHERE slug = 'sira11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'معركة بدر الكبرى (2)', 'sira11u2l2', 1, '{"end_page":68,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u2l2.html","start_page":59,"lesson_code":"u2l2","lesson_name":"معركة بدر الكبرى (2)"}'
FROM modules WHERE slug = 'sira11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'معركة أحد', 'sira11u2l3', 2, '{"end_page":80,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u2l3.html","start_page":69,"lesson_code":"u2l3","lesson_name":"معركة أحد"}'
FROM modules WHERE slug = 'sira11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'معركة الأحزاب (?)', 'sira11u2l4', 3, '{"end_page":88,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u2l4.html","start_page":81,"lesson_code":"u2l4","lesson_name":"معركة الأحزاب (?)"}'
FROM modules WHERE slug = 'sira11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'معركة الأحزاب (2) وإجلاء بني قريظة', 'sira11u2l5', 4, '{"end_page":89,"html_path":"11th\\al_sira_part1_11th\\clean\\sira11u2l5.html","start_page":89,"lesson_code":"u2l5","lesson_name":"معركة الأحزاب (2) وإجلاء بني قريظة"}'
FROM modules WHERE slug = 'sira11u2'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'غزوة بدر الكبرى', 'sira11p2u1l1', 0, '{"end_page":17,"start_page":7,"lesson_code":"u1l1","lesson_name":"غزوة بدر الكبرى"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'رجال برزوا في معركة بدر', 'sira11p2u1l2', 1, '{"end_page":24,"start_page":18,"lesson_code":"u1l2","lesson_name":"رجال برزوا في معركة بدر"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'غزوة أحد', 'sira11p2u1l3', 2, '{"end_page":34,"start_page":25,"lesson_code":"u1l3","lesson_name":"غزوة أحد"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'مواقف من غزوة أحد', 'sira11p2u1l4', 3, '{"end_page":39,"html_path":"11th\\al_sira_part2_11th\\clean\\sira11u1l4.html","start_page":35,"lesson_code":"u1l4","lesson_name":"مواقف من غزوة أحد"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'أصحاب الرجيع وبئر معونة', 'sira11p2u1l5', 4, '{"end_page":43,"html_path":"11th\\al_sira_part2_11th\\clean\\sira11u1l5.html","start_page":40,"lesson_code":"u1l5","lesson_name":"أصحاب الرجيع وبئر معونة"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'غزوة الأحزاب', 'sira11p2u1l6', 5, '{"end_page":51,"html_path":"11th\\al_sira_part2_11th\\clean\\sira11u1l6.html","start_page":44,"lesson_code":"u1l6","lesson_name":"غزوة الأحزاب"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'رجال ومواقف من غزوة الأحزاب', 'sira11p2u1l7', 6, '{"end_page":56,"html_path":"11th\\al_sira_part2_11th\\clean\\sira11u1l7.html","start_page":52,"lesson_code":"u1l7","lesson_name":"رجال ومواقف من غزوة الأحزاب"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'على بن أبي طالب رضي الله', 'sira11p2u1l8', 7, '{"end_page":57,"start_page":57,"lesson_code":"u1l8","lesson_name":"على بن أبي طالب رضي الله"}'
FROM modules WHERE slug = 'sira11p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'الْعِبَادَةُ الْحَقَّةُ (قِرَاءَةُ)', 'ar7p2u1l1', 0, '{"end_page":14,"start_page":10,"lesson_code":"u1l1","lesson_name":"الْعِبَادَةُ الْحَقَّةُ (قِرَاءَةُ)"}'
FROM modules WHERE slug = 'ar7p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'النَّحْوُ ( النَّكِرَةُ وَالْمَعْرِفَةُ)', 'ar7p2u1l2', 1, '{"end_page":19,"start_page":15,"lesson_code":"u1l2","lesson_name":"النَّحْوُ ( النَّكِرَةُ وَالْمَعْرِفَةُ)"}'
FROM modules WHERE slug = 'ar7p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;
INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, 'تَطْبِيقَاتُ إِمْلَائِيَّةٌ', 'ar7p2u1l3', 2, '{"end_page":22,"start_page":20,"lesson_code":"u1l3","lesson_name":"تَطْبِيقَاتُ إِمْلَائِيَّةٌ"}'
FROM modules WHERE slug = 'ar7p2u1'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;

COMMIT;