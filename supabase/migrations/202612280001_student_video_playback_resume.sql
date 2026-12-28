-- Persist each student's last playback position for Academy video resources.
ALTER TABLE public.student_resource_progress
  ADD COLUMN IF NOT EXISTS last_position_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS duration_seconds integer;

-- Keep playback values within valid video-duration bounds.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'student_resource_progress_last_position_nonnegative'
      AND conrelid = 'public.student_resource_progress'::regclass
  ) THEN
    ALTER TABLE public.student_resource_progress
      ADD CONSTRAINT student_resource_progress_last_position_nonnegative
      CHECK (last_position_seconds >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'student_resource_progress_duration_positive'
      AND conrelid = 'public.student_resource_progress'::regclass
  ) THEN
    ALTER TABLE public.student_resource_progress
      ADD CONSTRAINT student_resource_progress_duration_positive
      CHECK (duration_seconds IS NULL OR duration_seconds > 0);
  END IF;
END;
$$;

-- Save playback progress only for a video belonging to the authenticated
-- student's own enrollment. Existing completion status is never downgraded.
CREATE OR REPLACE FUNCTION public.academy_save_student_video_progress(
  p_enrollment_id uuid,
  p_resource_id uuid,
  p_last_position_seconds integer,
  p_duration_seconds integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to save video progress.';
  END IF;

  IF p_last_position_seconds IS NULL OR p_last_position_seconds < 0 THEN
    RAISE EXCEPTION 'The video playback position is invalid.';
  END IF;

  IF p_duration_seconds IS NULL OR p_duration_seconds <= 0 THEN
    RAISE EXCEPTION 'The video duration is invalid.';
  END IF;

  SELECT enrollment.student_id
    INTO v_student_id
  FROM public.student_enrollments AS enrollment
  INNER JOIN public.student_profiles AS student
    ON student.id = enrollment.student_id
  INNER JOIN public.academy_program_resources AS resource
    ON resource.id = p_resource_id
   AND resource.resource_type = 'video'
  INNER JOIN public.academy_program_lessons AS lesson
    ON lesson.id = resource.lesson_id
  INNER JOIN public.academy_program_modules AS module
    ON module.id = lesson.module_id
   AND module.program_id = enrollment.program_id
  WHERE enrollment.id = p_enrollment_id
    AND student.user_id = auth.uid();

  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'You are not authorised to save progress for this video.';
  END IF;

  INSERT INTO public.student_resource_progress (
    student_id,
    enrollment_id,
    resource_id,
    status,
    started_at,
    last_accessed_at,
    last_position_seconds,
    duration_seconds
  )
  VALUES (
    v_student_id,
    p_enrollment_id,
    p_resource_id,
    'in_progress',
    now(),
    now(),
    LEAST(p_last_position_seconds, p_duration_seconds),
    p_duration_seconds
  )
  ON CONFLICT (enrollment_id, resource_id)
  DO UPDATE SET
    last_position_seconds = LEAST(EXCLUDED.last_position_seconds, EXCLUDED.duration_seconds),
    duration_seconds = EXCLUDED.duration_seconds,
    last_accessed_at = now(),
    updated_at = now(),
    status = CASE
      WHEN student_resource_progress.status = 'completed' THEN 'completed'
      ELSE 'in_progress'
    END;
END;
$$;

REVOKE ALL ON FUNCTION public.academy_save_student_video_progress(uuid, uuid, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.academy_save_student_video_progress(uuid, uuid, integer, integer) TO authenticated;
