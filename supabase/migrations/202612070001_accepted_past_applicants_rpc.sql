-- Migration: Safe RPC exposing accepted (LOLOS) past-period applicants & scores to authenticated users

CREATE OR REPLACE FUNCTION public.get_accepted_past_applicants(p_period_id bigint DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN '[]'::jsonb
    ELSE COALESCE(
      (
        SELECT jsonb_agg(row_obj ORDER BY period_id DESC, rank_position ASC NULLS LAST, total_score DESC NULLS LAST, id ASC)
        FROM (
          SELECT
            a.id,
            a.period_id,
            rp.name AS period_name,
            rp.academic_year,
            rp.semester_label,
            rp.quota_target AS period_quota,
            a.nim,
            a.full_name,
            a.angkatan,
            a.day1_score,
            a.day2_score,
            a.day3_score,
            a.total_score,
            a.rank_position,
            COALESCE(hl.name, pl.name, 'Lab Teknik Informatika UTM') AS homebase_lab_name,
            a.bpmn_state
          FROM public.applications a
          JOIN public.recruitment_periods rp ON rp.id = a.period_id
          LEFT JOIN public.labs hl ON hl.id = a.assigned_homebase_lab_id
          LEFT JOIN public.labs pl ON pl.id = a.preferred_lab_id
          WHERE a.final_decision = 'LOLOS'
            AND rp.status = 'CLOSED'
            AND (p_period_id IS NULL OR a.period_id = p_period_id)
        ) t
        CROSS JOIN LATERAL (
          SELECT jsonb_build_object(
            'id', t.id,
            'period_id', t.period_id,
            'period_name', t.period_name,
            'academic_year', t.academic_year,
            'semester_label', t.semester_label,
            'period_quota', t.period_quota,
            'nim', t.nim,
            'full_name', t.full_name,
            'angkatan', t.angkatan,
            'day1_score', t.day1_score,
            'day2_score', t.day2_score,
            'day3_score', t.day3_score,
            'total_score', t.total_score,
            'rank_position', t.rank_position,
            'homebase_lab_name', t.homebase_lab_name,
            'bpmn_state', t.bpmn_state
          ) AS row_obj
        ) s
      ),
      '[]'::jsonb
    )
  END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_accepted_past_applicants(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_accepted_past_applicants(bigint) TO authenticated;
