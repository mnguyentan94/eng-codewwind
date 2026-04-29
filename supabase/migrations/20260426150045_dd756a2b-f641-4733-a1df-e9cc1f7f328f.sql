
-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  learning_path TEXT CHECK (learning_path IN ('business','exam')),
  streak INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  last_active DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ============ VOCABULARY DECK ============
CREATE TABLE public.vocabulary_deck (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  ipa TEXT,
  word_type TEXT,
  meaning_vn TEXT,
  example_en TEXT,
  context_vn TEXT,
  related_words JSONB DEFAULT '[]'::jsonb,
  mnemonic_vi TEXT,
  image_url TEXT,
  image_prompt TEXT,
  priority BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, word)
);

ALTER TABLE public.vocabulary_deck ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own vocab" ON public.vocabulary_deck
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own vocab" ON public.vocabulary_deck
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own vocab" ON public.vocabulary_deck
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own vocab" ON public.vocabulary_deck
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX vocab_user_idx ON public.vocabulary_deck(user_id, created_at DESC);

-- ============ REVIEW QUEUE ============
CREATE TABLE public.review_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  vocab_id UUID NOT NULL REFERENCES public.vocabulary_deck(id) ON DELETE CASCADE,
  next_review_date DATE NOT NULL DEFAULT CURRENT_DATE,
  interval_days INTEGER NOT NULL DEFAULT 1,
  ease_factor FLOAT NOT NULL DEFAULT 2.5,
  repetitions INTEGER NOT NULL DEFAULT 0,
  last_rating INTEGER,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, vocab_id)
);

ALTER TABLE public.review_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own queue" ON public.review_queue
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own queue" ON public.review_queue
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own queue" ON public.review_queue
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own queue" ON public.review_queue
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX review_due_idx ON public.review_queue(user_id, next_review_date);

-- ============ GAPFILL ============
CREATE TABLE public.gapfill_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  words_used JSONB,
  score INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.gapfill_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users gapfill select" ON public.gapfill_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users gapfill insert" ON public.gapfill_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ============ ROLEPLAY ============
CREATE TABLE public.roleplay_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scenario TEXT,
  conversation JSONB,
  words_used JSONB,
  ai_feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.roleplay_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users roleplay select" ON public.roleplay_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users roleplay insert" ON public.roleplay_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ============ AUTO-CREATE PROFILE ON SIGNUP ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ SEED DEMO WORDS FUNCTION ============
CREATE OR REPLACE FUNCTION public.seed_demo_words(_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  INSERT INTO public.vocabulary_deck (user_id, word, ipa, word_type, meaning_vn, example_en, context_vn, mnemonic_vi, related_words, image_prompt)
  VALUES
    (_user_id, 'negotiate', '/nɪˈɡoʊʃieɪt/', 'verb', 'đàm phán, thương lượng', 'We need to **negotiate** the terms before signing.', 'Dùng trong email, cuộc họp thương mại hoặc xin điểm IELTS Speaking', '"nhai gót" — hình dung hai sếp đang nhai gót giày nhau để ký hợp đồng 😄', '["negotiation","negotiator","negotiate a deal"]'::jsonb, 'two business people chewing shoe heels at conference table'),
    (_user_id, 'deadline', '/ˈdɛdlaɪn/', 'noun', 'hạn chót, thời hạn cuối', 'The project **deadline** is this Friday at 5 PM.', 'Từ cực phổ biến trong môi trường làm việc và bài thi', '"chết dây" — dây điện đứt đúng hạn chót nộp bài 💀', '["meet a deadline","tight deadline","extend the deadline"]'::jsonb, 'broken electric wire next to alarm clock'),
    (_user_id, 'proposal', '/prəˈpoʊzəl/', 'noun', 'đề xuất, bản đề nghị', 'Please review the **proposal** before our meeting.', 'Dùng khi trình bày ý tưởng hoặc kế hoạch trong công việc/học thuật', '"pro pò zồ" — chuyên gia cầu hôn bằng một bản kế hoạch 💍', '["business proposal","propose","submit a proposal"]'::jsonb, 'man proposing with business document instead of ring'),
    (_user_id, 'collaborate', '/kəˈlæbəreɪt/', 'verb', 'cộng tác, hợp tác', 'Our teams will **collaborate** on this project.', 'Thể hiện tinh thần làm việc nhóm — rất được ưa chuộng trong CV', '"co la bô rết" — cả đội cùng co ro dưới mưa để hoàn thành dự án 🌧️', '["collaboration","collaborative","collaborator"]'::jsonb, 'team huddled under one umbrella with laptops'),
    (_user_id, 'implement', '/ˈɪmplɪmɛnt/', 'verb', 'thực hiện, triển khai', 'We plan to **implement** the new system next month.', 'Dùng khi nói về việc đưa kế hoạch vào thực tế', '"im plì mẹt" — im lặng mà vẫn cứ làm — đó là triển khai 😅', '["implementation","implemented","implement a plan"]'::jsonb, 'silent worker building a robot in workshop'),
    (_user_id, 'priority', '/praɪˈɔrɪti/', 'noun', 'ưu tiên, điều quan trọng nhất', 'Customer satisfaction is our top **priority**.', 'Dùng để nói về thứ tự quan trọng trong công việc hoặc cuộc sống', '"pờ rồi ority" — pờ rồi mới đến việc khác — cái này phải làm trước tiên! 🥇', '["prioritize","top priority","high priority"]'::jsonb, 'gold medal on top of stack of papers'),
    (_user_id, 'innovative', '/ˈɪnəveɪtɪv/', 'adjective', 'sáng tạo, đổi mới', 'The company is known for its **innovative** solutions.', 'Từ hay xuất hiện trong bài IELTS Reading và Writing Task 2', '"in nô vêi típ" — nhảy vào nước rồi vẫy tay kiểu mới — innovation! 🏊', '["innovate","innovation","innovator"]'::jsonb, 'swimmer doing creative new stroke in pool'),
    (_user_id, 'sustainable', '/səˈsteɪnəbl/', 'adjective', 'bền vững', 'We need a **sustainable** approach to energy use.', 'Từ chủ đề môi trường — xuất hiện nhiều trong IELTS Academic', '"sớt tên nơ bồ" — sớt tên lên bảng bền vững như cây xanh 🌿', '["sustainability","sustain","sustainably"]'::jsonb, 'green tree growing from chalkboard with names')
  ON CONFLICT (user_id, word) DO NOTHING;

  -- Add to review queue, all due today
  INSERT INTO public.review_queue (user_id, vocab_id, next_review_date)
  SELECT _user_id, id, CURRENT_DATE
  FROM public.vocabulary_deck
  WHERE user_id = _user_id
  ON CONFLICT (user_id, vocab_id) DO NOTHING;
END;
$$;
