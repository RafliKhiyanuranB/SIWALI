-- Replace non-existent placeholder domain siwali.if.trunojoyo.ac.id with empty string
UPDATE public.recruitment_periods
SET group_channel_url = ''
WHERE group_channel_url LIKE '%siwali.if.trunojoyo.ac.id%';

UPDATE public.applications
SET test_schedule = jsonb_set(test_schedule, '{channel}', '""'::jsonb)
WHERE test_schedule IS NOT NULL
  AND test_schedule->>'channel' LIKE '%siwali.if.trunojoyo.ac.id%';
