ALTER TABLE public.vocabulary_deck
  ADD COLUMN IF NOT EXISTS topic text,
  ADD COLUMN IF NOT EXISTS source text;

CREATE INDEX IF NOT EXISTS idx_vocabulary_deck_topic
  ON public.vocabulary_deck (user_id, topic);
