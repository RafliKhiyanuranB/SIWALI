-- Migration: Fix SQL 3-valued NULL logic in trigger guard functions when app.in_bpmn_rpc is unset

CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := COALESCE(current_setting('app.in_bpmn_rpc', true) = '1', false);
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_pengurus()) AND NOT v_in_rpc THEN
      RAISE EXCEPTION 'Tidak diizinkan mengubah peran akun secara langsung.';
    END IF;
  END IF;
  IF NEW.homebase_lab_id IS DISTINCT FROM OLD.homebase_lab_id THEN
    IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_pengurus()) THEN
      RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak menetapkan homebase lab.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_application_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := COALESCE(current_setting('app.in_bpmn_rpc', true) = '1', false);
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_staff()) AND NOT v_in_rpc THEN
    IF NEW.bpmn_state NOT IN ('DRAFT', 'MENUNGGU_VALIDASI')
       OR NEW.final_decision <> 'PENDING'
       OR NEW.assigned_homebase_lab_id IS NOT NULL
       OR NEW.meetup_confirmed IS DISTINCT FROM false
       OR NEW.total_score IS NOT NULL
       OR NEW.rank_position IS NOT NULL
       OR NEW.day1_score IS NOT NULL
       OR NEW.day2_score IS NOT NULL
       OR NEW.day3_score IS NOT NULL THEN
      RAISE EXCEPTION 'Tidak berhak menetapkan status seleksi atau nilai saat pendaftaran.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_application_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := COALESCE(current_setting('app.in_bpmn_rpc', true) = '1', false);
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_staff()) AND NOT v_in_rpc THEN
    IF NEW.day1_attended IS DISTINCT FROM OLD.day1_attended
       OR NEW.day1_score IS DISTINCT FROM OLD.day1_score
       OR NEW.day1_rubric IS DISTINCT FROM OLD.day1_rubric
       OR NEW.day2_attended IS DISTINCT FROM OLD.day2_attended
       OR NEW.day2_score IS DISTINCT FROM OLD.day2_score
       OR NEW.day2_rubric IS DISTINCT FROM OLD.day2_rubric
       OR NEW.day3_attended IS DISTINCT FROM OLD.day3_attended
       OR NEW.day3_score IS DISTINCT FROM OLD.day3_score
       OR NEW.day3_rubric IS DISTINCT FROM OLD.day3_rubric
       OR NEW.total_score IS DISTINCT FROM OLD.total_score
       OR NEW.rank_position IS DISTINCT FROM OLD.rank_position
       OR NEW.final_decision IS DISTINCT FROM OLD.final_decision
       OR NEW.final_notes IS DISTINCT FROM OLD.final_notes
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.assigned_homebase_lab_id IS DISTINCT FROM OLD.assigned_homebase_lab_id
       OR NEW.selection_group IS DISTINCT FROM OLD.selection_group
       OR NEW.test_schedule IS DISTINCT FROM OLD.test_schedule
       OR NEW.validation_result IS DISTINCT FROM OLD.validation_result
       OR NEW.meetup_confirmed IS DISTINCT FROM OLD.meetup_confirmed
       OR NEW.meetup_confirmed_at IS DISTINCT FROM OLD.meetup_confirmed_at THEN
      RAISE EXCEPTION 'Tidak berhak mengubah hasil seleksi atau homebase secara langsung.';
    END IF;

    IF NEW.bpmn_state IS DISTINCT FROM OLD.bpmn_state THEN
      IF NOT (OLD.bpmn_state IN ('DRAFT', 'PERLU_REVISI', 'MENUNGGU_VALIDASI') AND NEW.bpmn_state = 'MENUNGGU_VALIDASI') THEN
        RAISE EXCEPTION 'Perubahan status BPMN hanya boleh melalui prosedur sistem.';
      END IF;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_assistant_selections()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_rpc boolean := COALESCE(current_setting('app.in_bpmn_rpc', true) = '1', false);
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT (SELECT private.is_pengurus()) THEN
    IF TG_OP = 'INSERT' THEN
      IF NOT v_in_rpc OR NEW.pembekalan_completed IS DISTINCT FROM false OR NEW.status <> 'VALID_MENUNGGU_PEMBEKALAN' THEN
        RAISE EXCEPTION 'Pemilihan MK wajib melalui validasi sistem.';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF OLD.pembekalan_completed = true OR NEW.pembekalan_completed IS DISTINCT FROM OLD.pembekalan_completed OR NEW.status <> 'DIBATALKAN' THEN
        RAISE EXCEPTION 'Hanya Pengurus Lab yang berhak mengesahkan pembekalan dan mengubah status penugasan.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
