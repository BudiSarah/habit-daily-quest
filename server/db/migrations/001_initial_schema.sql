CREATE TABLE public.users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  email_verified_at TIMESTAMPTZ,
  failed_login_count INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
  locked_until TIMESTAMPTZ,
  role TEXT NOT NULL DEFAULT 'player',
  gems INTEGER NOT NULL DEFAULT 1000 CHECK (gems >= 0),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  exp INTEGER NOT NULL DEFAULT 0 CHECK (exp >= 0),
  last_login DATE,
  equipped_border TEXT,
  equipped_font TEXT,
  equipped_theme TEXT,
  standard_pity INTEGER NOT NULL DEFAULT 0 CHECK (standard_pity >= 0),
  limited_pity INTEGER NOT NULL DEFAULT 0 CHECK (limited_pity >= 0),
  limited_guaranteed BOOLEAN NOT NULL DEFAULT FALSE,
  shards INTEGER NOT NULL DEFAULT 0 CHECK (shards >= 0),
  last_reset_date DATE,
  streak_shield INTEGER NOT NULL DEFAULT 0 CHECK (streak_shield >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT users_email_key UNIQUE (email)
);

CREATE TABLE public.habits (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  streak INTEGER NOT NULL DEFAULT 0 CHECK (streak >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.inventory (
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE public.gacha_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  rarity TEXT NOT NULL,
  banner_type TEXT NOT NULL,
  pulled_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.daily_activity (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  completed_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  UNIQUE (user_id, activity_date)
);

CREATE TABLE public.limited_banners (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  rate_up_item_id TEXT NOT NULL,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date > start_date)
);

CREATE INDEX habits_user_sort_idx
  ON public.habits (user_id, sort_order, id);
CREATE INDEX users_leaderboard_idx
  ON public.users (level DESC, exp DESC);
CREATE INDEX gacha_history_user_idx
  ON public.gacha_history (user_id);
CREATE INDEX daily_activity_user_date_idx
  ON public.daily_activity (user_id, activity_date);
CREATE INDEX limited_banners_active_start_idx
  ON public.limited_banners (start_date)
  WHERE is_active = TRUE;

CREATE TABLE public.auth_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  replaced_by_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX auth_sessions_user_active_idx
  ON public.auth_sessions (user_id)
  WHERE revoked_at IS NULL;

CREATE TABLE public.password_reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX password_reset_tokens_user_idx
  ON public.password_reset_tokens (user_id);