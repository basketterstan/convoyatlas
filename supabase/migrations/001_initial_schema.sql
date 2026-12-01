-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- COMPANIES
-- ============================================================
create table companies (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  address text not null default '',
  city text not null default '',
  postal_code text not null default '',
  country text not null default 'België',
  vat_number text,
  iban text,
  phone text,
  email text,
  logo_url text,
  default_vat_rate numeric(5,2) not null default 21,
  invoice_prefix text not null default 'F',
  invoice_sequence integer not null default 1,
  created_at timestamptz not null default now()
);

-- ============================================================
-- PROFILES (extends auth.users)
-- ============================================================
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid references companies(id) on delete set null,
  full_name text not null default '',
  role text not null default 'driver' check (role in ('admin', 'driver')),
  phone text,
  created_at timestamptz not null default now()
);

-- Auto-create profile on signup
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ============================================================
-- CLIENTS
-- ============================================================
create table clients (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  address text not null default '',
  city text not null default '',
  postal_code text not null default '',
  country text not null default 'België',
  vat_number text,
  email text,
  phone text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- TARIFFS
-- ============================================================
create table tariffs (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  name text not null,
  price_per_km numeric(10,4) not null default 0,
  hourly_rate numeric(10,2) not null default 0,
  loading_surcharge numeric(10,2) not null default 0,
  unloading_surcharge numeric(10,2) not null default 0,
  fuel_surcharge numeric(10,2) not null default 0,
  vat_rate numeric(5,2) not null default 21,
  created_at timestamptz not null default now()
);

-- ============================================================
-- TRIPS
-- ============================================================
create table trips (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  driver_id uuid not null references profiles(id) on delete restrict,
  client_id uuid not null references clients(id) on delete restrict,
  tariff_id uuid not null references tariffs(id) on delete restrict,
  invoice_id uuid, -- filled after invoicing
  start_address text,
  end_address text,
  start_lat numeric(10,7),
  start_lng numeric(10,7),
  end_lat numeric(10,7),
  end_lng numeric(10,7),
  gps_track jsonb, -- array of {lat, lng, timestamp} points
  start_time timestamptz not null,
  end_time timestamptz,
  distance_km numeric(10,2),
  duration_minutes integer,
  loading_stops integer not null default 0,
  unloading_stops integer not null default 0,
  fuel_surcharge boolean not null default false,
  notes text,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'invoiced')),
  created_at timestamptz not null default now()
);

-- ============================================================
-- INVOICES
-- ============================================================
create table invoices (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  client_id uuid not null references clients(id) on delete restrict,
  invoice_number text not null,
  issue_date date not null default current_date,
  due_date date not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'overdue')),
  subtotal numeric(12,2) not null default 0,
  vat_amount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  notes text,
  pdf_url text,
  created_at timestamptz not null default now(),
  unique(company_id, invoice_number)
);

-- ============================================================
-- INVOICE ITEMS
-- ============================================================
create table invoice_items (
  id uuid primary key default uuid_generate_v4(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  trip_id uuid references trips(id) on delete set null,
  description text not null,
  quantity numeric(10,3) not null default 1,
  unit_price numeric(12,4) not null default 0,
  vat_rate numeric(5,2) not null default 21,
  total numeric(12,2) not null default 0
);

-- FK from trips to invoices (after invoices table exists)
alter table trips add constraint trips_invoice_id_fkey
  foreign key (invoice_id) references invoices(id) on delete set null;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table companies enable row level security;
alter table profiles enable row level security;
alter table clients enable row level security;
alter table tariffs enable row level security;
alter table trips enable row level security;
alter table invoices enable row level security;
alter table invoice_items enable row level security;

-- Helper: get current user's company_id
create or replace function my_company_id()
returns uuid language sql security definer stable as $$
  select company_id from profiles where id = auth.uid()
$$;

-- Helper: get current user's role
create or replace function my_role()
returns text language sql security definer stable as $$
  select role from profiles where id = auth.uid()
$$;

-- COMPANIES: users can only see/edit their own company
create policy "companies: eigen bedrijf" on companies
  for all using (id = my_company_id());

-- PROFILES: eigen profiel + collega's in zelfde bedrijf
create policy "profiles: zelfde bedrijf" on profiles
  for select using (company_id = my_company_id() or id = auth.uid());

create policy "profiles: eigen profiel bijwerken" on profiles
  for update using (id = auth.uid());

-- CLIENTS: zelfde bedrijf
create policy "clients: zelfde bedrijf" on clients
  for all using (company_id = my_company_id());

-- TARIFFS: zelfde bedrijf
create policy "tariffs: zelfde bedrijf" on tariffs
  for all using (company_id = my_company_id());

-- TRIPS: chauffeur ziet eigen ritten; admin ziet alles van bedrijf
create policy "trips: chauffeur eigen ritten" on trips
  for all using (
    company_id = my_company_id() and (
      driver_id = auth.uid() or my_role() = 'admin'
    )
  );

-- INVOICES: alleen admins
create policy "invoices: admin only" on invoices
  for all using (company_id = my_company_id() and my_role() = 'admin');

-- INVOICE ITEMS: via invoice
create policy "invoice_items: via invoice" on invoice_items
  for all using (
    invoice_id in (
      select id from invoices where company_id = my_company_id()
    )
  );

-- ============================================================
-- INDEXES
-- ============================================================
create index trips_company_id_idx on trips(company_id);
create index trips_driver_id_idx on trips(driver_id);
create index trips_client_id_idx on trips(client_id);
create index trips_status_idx on trips(status);
create index trips_start_time_idx on trips(start_time desc);
create index invoices_company_id_idx on invoices(company_id);
create index invoices_client_id_idx on invoices(client_id);
create index invoices_status_idx on invoices(status);
create index invoice_items_invoice_id_idx on invoice_items(invoice_id);
