-- ==============================================================================
-- Migration: Teacher Tutoring Store, Availability Schedule & Student Booking Orders
-- Description: Supports teacher service store (pricing in YER and Points), weekly
--              availability scheduling, and student appointments for 1-on-1 and
--              group interactive study sessions.
-- ==============================================================================

-- 1. Teacher Tutoring Offerings / Service Packages
CREATE TABLE IF NOT EXISTS public.teacher_tutoring_offerings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    session_type TEXT NOT NULL DEFAULT 'one_on_one' CHECK (session_type IN ('one_on_one', 'small_group', 'exam_workshop')),
    subject TEXT NOT NULL,
    grade TEXT,
    duration_minutes INT NOT NULL DEFAULT 60,
    price_yer NUMERIC(10, 2) NOT NULL DEFAULT 0,
    price_points INT NOT NULL DEFAULT 0,
    max_students INT NOT NULL DEFAULT 1,
    features TEXT[] DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Teacher Weekly Availability Schedule Slots
CREATE TABLE IF NOT EXISTS public.teacher_availability_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    day_of_week TEXT NOT NULL CHECK (day_of_week IN ('saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday')),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    slot_type TEXT NOT NULL DEFAULT 'any' CHECK (slot_type IN ('any', 'one_on_one', 'small_group')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Teacher Booking Orders & Tutoring Appointments
CREATE TABLE IF NOT EXISTS public.teacher_booking_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code TEXT UNIQUE NOT NULL,
    teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    student_phone TEXT NOT NULL,
    student_avatar TEXT,
    offering_id UUID REFERENCES public.teacher_tutoring_offerings(id) ON DELETE SET NULL,
    offering_title TEXT NOT NULL,
    session_type TEXT NOT NULL DEFAULT 'one_on_one',
    subject TEXT NOT NULL,
    grade TEXT,
    topic_description TEXT,
    booking_date DATE NOT NULL,
    booking_time TEXT NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 60,
    number_of_students INT NOT NULL DEFAULT 1,
    pricing_type TEXT NOT NULL DEFAULT 'yer' CHECK (pricing_type IN ('yer', 'points', 'free')),
    amount_yer NUMERIC(10, 2) NOT NULL DEFAULT 0,
    amount_points INT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'declined')),
    payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'points_deducted', 'cash_arranged', 'hawala_pending', 'paid')),
    payment_method TEXT DEFAULT 'cash_arranged',
    meeting_link TEXT,
    session_room_url TEXT,
    whatsapp_message_sent BOOLEAN DEFAULT false,
    teacher_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_teacher_offerings_teacher_id ON public.teacher_tutoring_offerings(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_offerings_active ON public.teacher_tutoring_offerings(is_active);
CREATE INDEX IF NOT EXISTS idx_teacher_availability_teacher_id ON public.teacher_availability_slots(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_availability_day ON public.teacher_availability_slots(day_of_week);
CREATE INDEX IF NOT EXISTS idx_teacher_booking_orders_teacher ON public.teacher_booking_orders(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_booking_orders_student ON public.teacher_booking_orders(student_id);
CREATE INDEX IF NOT EXISTS idx_teacher_booking_orders_status ON public.teacher_booking_orders(status);
CREATE INDEX IF NOT EXISTS idx_teacher_booking_orders_date ON public.teacher_booking_orders(booking_date);

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.teacher_tutoring_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_availability_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_booking_orders ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies
-- Offerings: Public read active, Teacher manage own
DO $$
BEGIN
    DROP POLICY IF EXISTS "Public can view active offerings" ON public.teacher_tutoring_offerings;
    CREATE POLICY "Public can view active offerings"
        ON public.teacher_tutoring_offerings FOR SELECT
        USING (is_active = true OR auth.uid() = teacher_id);

    DROP POLICY IF EXISTS "Teachers can manage their own offerings" ON public.teacher_tutoring_offerings;
    CREATE POLICY "Teachers can manage their own offerings"
        ON public.teacher_tutoring_offerings FOR ALL
        USING (auth.uid() = teacher_id)
        WITH CHECK (auth.uid() = teacher_id);

    -- Availability: Public read, Teacher manage own
    DROP POLICY IF EXISTS "Public can view active availability" ON public.teacher_availability_slots;
    CREATE POLICY "Public can view active availability"
        ON public.teacher_availability_slots FOR SELECT
        USING (is_active = true OR auth.uid() = teacher_id);

    DROP POLICY IF EXISTS "Teachers can manage their availability" ON public.teacher_availability_slots;
    CREATE POLICY "Teachers can manage their availability"
        ON public.teacher_availability_slots FOR ALL
        USING (auth.uid() = teacher_id)
        WITH CHECK (auth.uid() = teacher_id);

    -- Booking Orders: Student can create, Teacher & Student can read and update
    DROP POLICY IF EXISTS "Students can insert booking orders" ON public.teacher_booking_orders;
    CREATE POLICY "Students can insert booking orders"
        ON public.teacher_booking_orders FOR INSERT
        WITH CHECK (auth.uid() = student_id);

    DROP POLICY IF EXISTS "Users can view their related booking orders" ON public.teacher_booking_orders;
    CREATE POLICY "Users can view their related booking orders"
        ON public.teacher_booking_orders FOR SELECT
        USING (auth.uid() = student_id OR auth.uid() = teacher_id);

    DROP POLICY IF EXISTS "Teachers and students can update their orders" ON public.teacher_booking_orders;

    DROP POLICY IF EXISTS "Teachers can update booking orders" ON public.teacher_booking_orders;
    CREATE POLICY "Teachers can update booking orders"
        ON public.teacher_booking_orders FOR UPDATE
        USING (auth.uid() = teacher_id);

    DROP POLICY IF EXISTS "Students can cancel their own orders" ON public.teacher_booking_orders;
    CREATE POLICY "Students can cancel their own orders"
        ON public.teacher_booking_orders FOR UPDATE
        USING (auth.uid() = student_id)
        WITH CHECK (status IN ('cancelled'));
END $$;
