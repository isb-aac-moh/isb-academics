-- Deleting an account (a student asking for their data to be removed, or a lead who has left)
-- failed if that person had granted someone access: user_roles.granted_by and
-- pending_roles.granted_by pointed at them with no delete rule. The record of who granted a role
-- now just clears; the role itself stays. The change log keeps who did what.

alter table public.user_roles drop constraint if exists user_roles_granted_by_fkey;
alter table public.user_roles add constraint user_roles_granted_by_fkey
  foreign key (granted_by) references public.users(id) on delete set null;

alter table public.pending_roles drop constraint if exists pending_roles_granted_by_fkey;
alter table public.pending_roles add constraint pending_roles_granted_by_fkey
  foreign key (granted_by) references public.users(id) on delete set null;
