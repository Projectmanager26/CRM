-- NexusCRM V9.2 Non-Destructive Upgrade
-- Fix legacy V6 NOT NULL constraint on nexora_assignment_rules.strategy that blocked new assignment rules

ALTER TABLE public.nexora_assignment_rules
  ALTER COLUMN strategy DROP NOT NULL;

ALTER TABLE public.nexora_assignment_rules
  ALTER COLUMN strategy SET DEFAULT 'round_robin';

UPDATE public.nexora_assignment_rules
SET strategy = COALESCE(NULLIF(rule_type, ''), 'round_robin')
WHERE strategy IS NULL OR strategy = '';

ALTER TABLE public.nexora_assignment_rules
  ALTER COLUMN priority_order SET DEFAULT 1;
