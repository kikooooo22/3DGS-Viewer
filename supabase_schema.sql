-- Create the scenes table
create table public.scenes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  description text,
  file_url text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Note: We will enable Row Level Security (RLS) policies later if we want strict privacy.
-- For now, disable it so we can prototype quickly.
alter table public.scenes disable row level security;

-- Create the POIs table
create table public.pois (
  id uuid default gen_random_uuid() primary key,
  scene_id uuid references public.scenes on delete cascade not null,
  title text not null,
  description text,
  world_position jsonb not null,
  cam_transform jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.pois disable row level security;

-- Create the Tours table
create table public.tours (
  id uuid default gen_random_uuid() primary key,
  scene_id uuid references public.scenes on delete cascade not null,
  name text default 'Guided Tour'::text not null,
  keyframes jsonb not null,
  mode text default 'loop'::text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.tours disable row level security;
