-- Nightbell. The chat may ask for anything; which room is free, what it costs and who has it is decided here.
create extension if not exists btree_gist;
create type stay_status as enum ('held', 'booked', 'cancelled');
create type speaker as enum ('guest', 'bot', 'person', 'desk');

create table team (user_id uuid primary key references auth.users on delete cascade, name text not null);
create table kinds (id text primary key, name text not null, price int not null check (price > 0), weekend int not null check (weekend > 0), sleeps int not null check (sleeps > 0), dogs boolean not null);
create table rooms (number int primary key, kind text not null references kinds);
create table chats (
  id uuid primary key, name text not null default '', handler text not null default 'bot' check (handler in ('bot', 'person')), waiting boolean not null default false,
  -- Goes up each time the guest writes or somebody takes over. A reply made for an older turn is refused.
  turn int not null default 0, made_at timestamptz not null default now(), last_at timestamptz not null default now()
);
create table stays (
  id uuid primary key default gen_random_uuid(), ref text not null unique, kind text not null references kinds, room int not null references rooms,
  arrive date not null, leave date not null, guests int not null check (guests between 1 and 4), dog boolean not null, total int not null check (total > 0),
  status stay_status not null default 'held', until timestamptz, because text check (because in ('guest', 'lapsed', 'swap')),
  name text not null default '', email text not null default '', phone text not null default '', chat uuid references chats on delete set null,
  check (leave > arrive), check ((status = 'held') = (until is not null)),
  check (status <> 'booked' or (name <> '' and email ~ '^\S+@\S+\.\S{2,}$' and length(regexp_replace(phone, '\D', '', 'g')) >= 9)),
  -- The promise: one room never has two stays on the same night. Leaving and arriving on the same day don't meet.
  constraint one_stay_a_night exclude using gist (room with =, daterange(arrive, leave) with &&) where (status <> 'cancelled')
);
create index on stays (chat);
create table messages (
  id uuid primary key default gen_random_uuid(), chat uuid not null references chats on delete cascade, seq bigint generated always as identity,
  who speaker not null, text text not null check (length(text) between 1 and 2000), card jsonb, at timestamptz not null default clock_timestamp()
);
create index on messages (chat, seq);
-- A stay booked elsewhere that a guest proved is theirs, with its reference and email.
create table linked (chat uuid references chats on delete cascade, stay uuid references stays on delete cascade, primary key (chat, stay));
create table facts (id text primary key, question text not null check (length(question) between 3 and 200), answer text not null check (length(answer) between 2 and 600), made_at timestamptz not null default clock_timestamp());
create table gaps (id uuid primary key default gen_random_uuid(), question text not null, chat uuid references chats on delete cascade, at timestamptz not null default now());

alter table team enable row level security; alter table kinds enable row level security; alter table rooms enable row level security; alter table chats enable row level security; alter table stays enable row level security;
alter table messages enable row level security; alter table linked enable row level security; alter table facts enable row level security; alter table gaps enable row level security;
-- No table is open to a browser. Everything goes through the functions below.
revoke all on all tables in schema public from anon, authenticated;

create function refuse(p_why text) returns void language plpgsql as $$ begin raise exception 'refused' using errcode = 'P0001', hint = jsonb_build_object('why', p_why)::text; end $$;
create function is_team() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from team where user_id = auth.uid()) $$;
create function team_only() returns void language plpgsql stable set search_path = public as $$ begin if not is_team() then raise exception 'team only' using errcode = '42501'; end if; end $$;
create function hotel_now() returns timestamp language sql stable as $$ select now() at time zone 'Europe/London' $$;

create function check_ask(p jsonb, out arrive date, out leave date, out guests int, out dog boolean) language plpgsql stable set search_path = public as $$
begin
  begin
    arrive := (p ->> 'arrive')::date; leave := (p ->> 'leave')::date; guests := (p ->> 'guests')::int; dog := coalesce((p ->> 'dog')::boolean, false);
  exception when others then perform refuse('dates'); end;
  if arrive is null or leave is null or guests is null or arrive < hotel_now()::date or leave <= arrive or leave - arrive > 14 or leave > hotel_now()::date + 365 or guests not between 1 and 4 then perform refuse('dates'); end if;
end $$;
create function price_of(p_kind text, p_arrive date, p_leave date, p_dog boolean) returns int language sql stable set search_path = public as $$
  select sum(case when extract(dow from d) in (5, 6) then k.weekend else k.price end + case when p_dog then 12 else 0 end)::int
  from kinds k, generate_series(p_arrive, p_leave - 1, interval '1 day') d where k.id = p_kind
$$;
-- A held room nobody finished booking goes back.
create function let_go() returns void language sql security definer set search_path = public as
  $$ update stays set status = 'cancelled', because = 'lapsed', until = null where status = 'held' and until <= now() $$;

create function stay_json(s stays) returns jsonb language sql stable as $$
  select jsonb_build_object('id', s.id, 'ref', s.ref, 'kind', s.kind, 'room', s.room, 'arrive', s.arrive, 'leave', s.leave, 'guests', s.guests, 'dog', s.dog, 'total', s.total,
    'status', case when s.status = 'held' and s.until <= now() then 'cancelled' else s.status::text end, 'until', case when s.until > now() then s.until end,
    'because', case when s.status = 'held' and s.until <= now() then 'lapsed' else s.because end, 'name', s.name, 'email', s.email, 'phone', s.phone, 'chat', s.chat)
$$;
create function chat_json(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'handler', c.handler, 'waiting', c.waiting, 'turn', c.turn,
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'who', m.who, 'text', m.text, 'card', m.card, 'at', m.at) order by m.seq), '[]') from messages m where m.chat = c.id),
    'stays', (select coalesce(jsonb_agg(stay_json(s)), '[]') from stays s where s.chat = c.id or exists (select 1 from linked l where l.chat = c.id and l.stay = s.id)))
  from chats c where c.id = p_id
$$;

create function free_rooms(p jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a record;
begin
  select * into a from check_ask(p);
  return (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'total', total, 'left', n) order by total), '[]') from (
    select k.id as kind, price_of(k.id, a.arrive, a.leave, a.dog) as total, count(*) as n
    from kinds k join rooms r on r.kind = k.id
    where k.sleeps >= a.guests and (k.dogs or not a.dog)
      and not exists (select 1 from stays s where s.room = r.number and (s.status = 'booked' or (s.status = 'held' and s.until > now())) and daterange(s.arrive, s.leave) && daterange(a.arrive, a.leave))
    group by k.id) x);
end $$;

-- The chat's id is its key: random, made on the guest's page, never listed to anyone but the team.
create function open_chat(p_id uuid) returns chats language plpgsql security definer set search_path = public as $$
declare c chats;
begin
  insert into chats (id) values (p_id) on conflict (id) do nothing;
  select * into c from chats where id = p_id for update;
  -- A conversation costs money to answer, so one page can't write forever.
  if (select count(*) from messages where chat = p_id and who = 'guest' and at > now() - interval '1 day') >= 80 then perform refuse('many'); end if;
  return c;
end $$;
create function guest_says(p_chat uuid, p_id uuid, p_text text) returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  perform open_chat(p_chat);
  -- The same press arriving twice is one message.
  if exists (select 1 from messages where id = p_id) then return null; end if;
  insert into messages (id, chat, who, text) values (p_id, p_chat, 'guest', left(trim(p_text), 1000));
  update chats set turn = turn + 1, last_at = now() where id = p_chat returning turn into v;
  return v;
exception when check_violation then perform refuse('details');
end $$;
create function call_person(p_chat uuid) returns void language plpgsql security definer set search_path = public as $$
declare c chats := open_chat(p_chat);
begin
  if c.waiting or c.handler = 'person' then return; end if;
  update chats set waiting = true, turn = turn + 1, last_at = now() where id = p_chat;
  insert into messages (chat, who, text) values (p_chat, 'desk', case when hotel_now()::time >= '07:00' and hotel_now()::time < '22:00' then 'You asked for a person. Someone at the desk will answer here.' else 'You asked for a person. The desk opens at 7 am and will answer here.' end);
end $$;

create function hold_room(p_chat uuid, p_kind text, p_ask jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; s stays; k kinds; r int; letters text := 'ACDEFHJKLMNPQRTUVWXY34679';
begin
  select * into a from check_ask(p_ask);
  select * into k from kinds where id = p_kind;
  if not found or k.sleeps < a.guests or (a.dog and not k.dogs) then perform refuse('gone'); end if;
  perform open_chat(p_chat);
  perform let_go();
  select * into s from stays where chat = p_chat and status = 'held';
  if found then
    if (s.kind, s.arrive, s.leave, s.guests, s.dog) = (p_kind, a.arrive, a.leave, a.guests, a.dog) then return stay_json(s); end if;
    update stays set status = 'cancelled', because = 'swap', until = null where id = s.id;
  end if;
  -- Two guests can reach for the last room at once. The constraint lets one through; the other tries the next room.
  for r in select number from rooms where kind = p_kind order by number loop
    begin
      insert into stays (ref, kind, room, arrive, leave, guests, dog, total, until, chat)
      values ('MAR-' || (select string_agg(substr(letters, 1 + floor(random() * 25)::int, 1), '') from generate_series(1, 4)), p_kind, r, a.arrive, a.leave, a.guests, a.dog, price_of(p_kind, a.arrive, a.leave, a.dog), now() + interval '10 minutes', p_chat)
      returning * into s;
      update chats set turn = turn + 1, last_at = now() where id = p_chat;
      insert into messages (chat, who, text) values (p_chat, 'guest', k.name || ', please');
      insert into messages (chat, who, text, card) values (p_chat, 'bot', format('Room %s is held for you for ten minutes. Who is it for?', r), jsonb_build_object('type', 'stay', 'id', s.id));
      return stay_json(s);
    exception when exclusion_violation or unique_violation then null;
    end;
  end loop;
  perform refuse('gone');
end $$;
create function book_stay(p_id uuid, p_guest jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare s stays;
begin
  select * into s from stays where id = p_id for update;
  if not found then perform refuse('missing'); end if;
  if s.status = 'booked' then return stay_json(s); end if;
  if s.status = 'cancelled' or s.until <= now() then perform refuse('lapsed'); end if;
  update stays set status = 'booked', until = null, name = left(trim(p_guest ->> 'name'), 80), email = lower(trim(p_guest ->> 'email')), phone = trim(p_guest ->> 'phone') where id = p_id returning * into s;
  update chats set name = s.name, last_at = now() where id = s.chat;
  insert into messages (chat, who, text) select s.chat, 'bot', format('That’s everything, %s. We’ll see you on %s, any time from 3 pm.', split_part(s.name, ' ', 1), to_char(s.arrive, 'FMDay FMDD FMMonth')) where s.chat is not null;
  return stay_json(s);
exception when check_violation or not_null_violation then perform refuse('details');
end $$;
create function cancel_stay(p_ref text, p_email text) returns jsonb language plpgsql security definer set search_path = public as $$
declare s stays;
begin
  select * into s from stays where ref = upper(trim(p_ref)) and email = lower(trim(p_email)) and email <> '' for update;
  if not found then perform refuse('missing'); end if;
  if s.status = 'cancelled' then return stay_json(s); end if;
  if hotel_now() >= s.arrive - 1 + time '14:00' then perform refuse('late'); end if;
  update stays set status = 'cancelled', because = 'guest', until = null where id = s.id returning * into s;
  return stay_json(s);
end $$;

-- What the assistant may do, called by the edge function only. It can look, link a stay the guest can prove, and answer.
create function link_stay(p_chat uuid, p_ref text, p_email text) returns jsonb language plpgsql security definer set search_path = public as $$
declare s stays;
begin
  select * into s from stays where ref = upper(trim(p_ref)) and email = lower(trim(p_email)) and email <> '';
  if not found then return null; end if;
  insert into linked (chat, stay) values (p_chat, s.id) on conflict do nothing;
  return stay_json(s);
end $$;
create function bot_says(p_chat uuid, p_turn int, p_text text, p_card jsonb, p_person boolean, p_gap text) returns boolean language plpgsql security definer set search_path = public as $$
declare c chats;
begin
  select * into c from chats where id = p_chat for update;
  -- The guest wrote again, or a person stepped in, while this was being thought up.
  if not found or c.turn <> p_turn or c.handler <> 'bot' then return false; end if;
  -- One answer to a turn, even if two were made.
  if (select who from messages where chat = p_chat order by seq desc limit 1) is distinct from 'guest' then return false; end if;
  insert into messages (chat, who, text, card) values (p_chat, 'bot', p_text, p_card);
  update chats set waiting = waiting or coalesce(p_person, false), last_at = now() where id = p_chat;
  if p_gap is not null then insert into gaps (question, chat) values (left(p_gap, 300), p_chat); end if;
  return true;
end $$;

-- The desk
create function all_chats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform team_only(); return (select coalesce(jsonb_agg(chat_json(id) order by last_at desc), '[]') from (select id, last_at from chats where last_at > now() - interval '30 days' order by last_at desc limit 100) x); end $$;
create function take_over(p_chat uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform team_only();
  update chats set handler = 'person', waiting = false, turn = turn + 1, last_at = now() where id = p_chat and handler = 'bot';
  if found then insert into messages (chat, who, text) select p_chat, 'desk', name || ' from the desk is here now.' from team where user_id = auth.uid(); end if;
end $$;
create function hand_back(p_chat uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform team_only();
  update chats set handler = 'bot', waiting = false, turn = turn + 1, last_at = now() where id = p_chat and handler = 'person';
  if found then insert into messages (chat, who, text) select p_chat, 'desk', name || ' has gone. The assistant is back.' from team where user_id = auth.uid(); end if;
end $$;
create function team_says(p_chat uuid, p_text text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform team_only();
  -- Two voices at once would confuse a guest, so take over first.
  if not exists (select 1 from chats where id = p_chat and handler = 'person') then perform refuse('missing'); end if;
  insert into messages (chat, who, text) values (p_chat, 'person', left(trim(p_text), 2000));
  update chats set last_at = now() where id = p_chat;
end $$;
create function stays_between(p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform team_only(); return (select coalesce(jsonb_agg(stay_json(s) order by s.arrive), '[]') from stays s where (s.status = 'booked' or (s.status = 'held' and s.until > now())) and s.arrive < least(p_to, p_from + 62) and s.leave > p_from); end $$;
create function all_facts() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform team_only(); return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'question', question, 'answer', answer) order by made_at desc), '[]') from facts); end $$;
create function save_fact(p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin perform team_only(); insert into facts (id, question, answer) values (p ->> 'id', trim(p ->> 'question'), trim(p ->> 'answer')) on conflict (id) do update set question = excluded.question, answer = excluded.answer; exception when check_violation or not_null_violation then perform refuse('details'); end $$;
create function drop_fact(p_id text) returns void language plpgsql security definer set search_path = public as $$ begin perform team_only(); delete from facts where id = p_id; end $$;
create function all_gaps() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform team_only(); return (select coalesce(jsonb_agg(to_jsonb(g) order by g.at desc), '[]') from gaps g); end $$;
create function close_gap(p_id uuid) returns void language plpgsql security definer set search_path = public as $$ begin perform team_only(); delete from gaps where id = p_id; end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function chat_json(uuid), free_rooms(jsonb), guest_says(uuid, uuid, text), call_person(uuid), hold_room(uuid, text, jsonb), book_stay(uuid, jsonb), cancel_stay(text, text) to anon, authenticated;
grant execute on function all_chats(), take_over(uuid), hand_back(uuid), team_says(uuid, text), stays_between(date, date), all_facts(), save_fact(jsonb), drop_fact(text), all_gaps(), close_gap(uuid) to authenticated;
grant execute on function chat_json(uuid), free_rooms(jsonb), link_stay(uuid, text, text), bot_says(uuid, int, text, jsonb, boolean, text), all_facts() to service_role;
grant select on facts, kinds to service_role;
