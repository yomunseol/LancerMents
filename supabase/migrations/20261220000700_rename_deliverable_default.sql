-- Replace the legacy organizer category default.

ALTER TABLE public.organizer_items
  ALTER COLUMN category SET DEFAULT 'Work item';

UPDATE public.organizer_items
SET category = 'Work item'
WHERE lower(trim(category)) = 'deliverable';

NOTIFY pgrst, 'reload schema';
