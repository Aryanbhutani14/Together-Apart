create table public.duo_sessions (
id uuid primary key,
owner text not null,
guest text not null,
expires bigint not null,
"left" text not null,
"right" text
);
alter table public.duo_sessions enable row level security;
revoke all on public.duo_sessions from anon, authenticated;
grant select, insert, update, delete on public.duo_sessions to service_role;
create index duo_expiry on public.duo_sessions(expires);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('duo-private','duo-private',false,12582912,array['application/json']);