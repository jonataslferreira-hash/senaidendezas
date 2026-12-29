begin;
create or replace function public.sl_remove_collaborator(p_document_id uuid,p_user_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare gid uuid;
begin
  select g.id into gid from public.sl_groups g
    join public.sl_group_documents d on d.group_id=g.id
    where d.id=p_document_id and g.owner_id=auth.uid() and g.owner_id<>p_user_id
    for update of g;
  if gid is null then raise exception 'Acesso negado'; end if;
  delete from public.sl_group_invites i using public.sl_group_documents d, auth.users u
    where d.group_id=gid and i.document_id=d.id and u.id=p_user_id
      and (i.accepted_by=p_user_id or lower(i.email)=lower(u.email));
  delete from public.sl_group_members where group_id=gid and user_id=p_user_id;
  if not found then raise exception 'Membro não encontrado'; end if;
end;
$$;
revoke all on function public.sl_remove_collaborator(uuid,uuid) from public,anon;
grant execute on function public.sl_remove_collaborator(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
