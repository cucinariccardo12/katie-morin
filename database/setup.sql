-- Katie Morin Art: database setup
-- Paste this whole file into Supabase > SQL Editor and click Run. Run it once, on a new empty project.

-- Tables
create table public.works (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  series text,
  year int,
  medium text,
  dimensions text,
  description text,
  image_path text not null,
  width int,
  height int,
  status text not null default 'available' check (status in ('available','sold','not_for_sale','private')),
  featured boolean not null default false,
  position int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  room_path text,
  kind text not null default 'painting' check (kind in ('painting','light')),
  art_path text,
  art_width int,
  art_height int,
  price int
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320),
  message text not null check (char_length(message) between 1 and 5000),
  work_slug text,
  created_at timestamptz not null default now()
);

create table public.settings (
  key text primary key,
  value text not null
);

-- Security: the public site can read works and settings and send inquiries, nothing else
alter table public.works enable row level security;
alter table public.inquiries enable row level security;
alter table public.settings enable row level security;
create policy "published works are public" on public.works for select using (published);
create policy "settings are public" on public.settings for select using (true);
create policy "anyone can send an inquiry" on public.inquiries for insert to anon, authenticated with check (true);

-- Image storage bucket (upload the files from the images folder into it afterwards)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('works', 'works', true, 26214400, array['image/jpeg','image/png','image/webp','image/avif']);

-- Content
insert into public.works
  (slug, title, series, description, image_path, width, height, room_path, kind, art_path, art_width, art_height, price, status, featured, position) values
('orbit',   'Orbit',   null,  'Loops and drips of oxblood, tangerine and lilac circle each other across a pale ground, held together by one dark vertical line.', 'orbit.jpg',   1184, 1328, 'orbit-room.jpg', 'painting', 'orbit-art.jpg',   1058, 1208, 4500, 'available', true,  1),
('pools',   'Pools',   null,  'Deep cobalt pools and pale blue eddies ripple out from a ringed centre, like water seen from above.',                         'pools.jpg',    829, 1024, 'pools.jpg',      'painting', 'pools-art.jpg',    775,  385, 4700, 'available', false, 2),
('spritz',  'Spritz',  null,  'A towering spritz, a blossom tree in full pink and two small figures, painted with a playful sense of scale.',               'spritz.jpg',  1086, 1448, null,             'painting', 'spritz-art.jpg',   943, 1137, 3900, 'available', true,  3),
('tide',    'Tide',    null,  'Long blue currents drift across a white field, loose and calm, like a tide line on wet sand.',                                'tide.jpg',     768, 1024, 'tide.jpg',       'painting', 'tide-art.jpg',     667,  484, 3500, 'available', false, 4),
('drift',   'Drift',   null,  'Thousands of fine lines in apricot, rose and powder blue swirl into a soft, shimmering field.',                              'drift.jpg',   1173, 1341, 'drift.jpg',      'painting', 'drift-art.jpg',   1008, 1127, 2600, 'available', false, 5),
('glow-iv', 'Glow IV', 'Glow','Ribbons of neon pink and dusty blue move through a tall panel, lit from behind.',                                             'glow-iv.jpg', 1024, 1536, 'glow-iv.jpg',    'light',    'glow-iv-art.jpg',  446, 1137, 3400, 'available', true,  6),
('glow-ii', 'Glow II', 'Glow','A long horizontal panel of molten yellow fading to hot pink and plum, lit from behind.',                                      'glow-ii.jpg',  854, 1024, 'glow-ii.jpg',    'light',    'glow-ii-art.jpg',  722,  308, 2000, 'available', false, 7),
('glow-iii','Glow III','Glow','A tall column of warm yellow inside a soft ember-red edge, lit from behind.',                                                 'glow-iii.jpg',1024, 1536, 'glow-iii.jpg',   'light',    'glow-iii-art.jpg', 417, 1130, 3900, 'available', false, 8),
('glow-i',  'Glow I',  'Glow','A tall panel that burns from a golden core to magenta and violet at its edges, lit from behind.',                             'glow-i.jpg',   662, 1024, 'glow-i.jpg',     'light',    'glow-i-art.jpg',   322,  753, 4500, 'available', false, 9);

insert into public.settings (key, value) values
('artist_name',   'Katie Morin'),
('tagline',       'Paintings in color and light.'),
('about',         'Katie Morin is a painter working in saturated color: glowing gradient light works, flowing abstract fields and the occasional figurative scene. [Placeholder: replace with Katie''s own bio.]'),
('contact_email', ''),
('instagram',     '');
