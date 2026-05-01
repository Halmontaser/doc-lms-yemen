-- Add demo simulators

DO $$ 
DECLARE
  v_tenant_id uuid;
  v_course_id uuid;
  v_module_id uuid;
  v_lesson_id uuid;
BEGIN
  -- Get or create default tenant
  SELECT id INTO v_tenant_id FROM tenants LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO tenants (name, slug) VALUES ('Demo Tenant', 'demo-tenant-' || gen_random_uuid()) RETURNING id INTO v_tenant_id;
  END IF;

  -- Create course
  INSERT INTO courses (tenant_id, title, description, slug)
  VALUES (v_tenant_id, 'PhET Simulator Course', 'Course to demonstrate external simulators', 'phet-demo-' || gen_random_uuid())
  RETURNING id INTO v_course_id;

  -- Create module
  INSERT INTO modules (course_id, title, order_index)
  VALUES (v_course_id, 'Physics Simulators', 0)
  RETURNING id INTO v_module_id;

  -- Create lesson
  INSERT INTO lessons (module_id, title, order_index)
  VALUES (v_module_id, 'Energy Skate Park', 0)
  RETURNING id INTO v_lesson_id;

  -- Create activity
  INSERT INTO activities (tenant_id, target_id, target_type, activity_type, title, content)
  VALUES (v_tenant_id, v_lesson_id, 'lesson', 'external_simulator', 'Energy Skate Park Simulator', '{"url": "https://phet.colorado.edu/sims/html/energy-skate-park-basics/latest/energy-skate-park-basics_en.html"}'::jsonb);

  -- Create another lesson for internal simulator
  INSERT INTO lessons (module_id, title, order_index)
  VALUES (v_module_id, 'Custom Internal Simulator', 1)
  RETURNING id INTO v_lesson_id;

  -- Create activity
  INSERT INTO activities (tenant_id, target_id, target_type, activity_type, title, content)
  VALUES (v_tenant_id, v_lesson_id, 'lesson', 'internal_simulator', 'Particle Sim', '{"js_code": "const canvas = document.createElement(''canvas''); document.body.appendChild(canvas); canvas.width = window.innerWidth; canvas.height = window.innerHeight; const ctx = canvas.getContext(''2d''); let t = 0; function draw() { ctx.fillStyle = ''rgba(0,0,0,0.1)''; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.fillStyle = ''white''; ctx.beginPath(); ctx.arc(canvas.width/2 + Math.cos(t) * 100, canvas.height/2 + Math.sin(t) * 100, 10, 0, Math.PI*2); ctx.fill(); t += 0.1; requestAnimationFrame(draw); } draw(); window.addEventListener(''resize'', () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; });"}'::jsonb);

END $$;
