-- Review photos: five per review, 5 MB, and storage access that follows the
-- review. The bucket is private. Public pages get a signed URL only for a
-- photo whose review is published on a public business. The author uploads
-- into that review's own folder (`{review_id}/{file}`). The author and an
-- admin can delete the file; the author, the business owner, and an admin
-- can still read it when the review is hidden.

create or replace function public.limit_review_photos()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.review_photos where review_id = new.review_id) >= 5 then
    raise exception 'too_many_photos';
  end if;
  return new;
end;
$$;

create or replace function public.review_photo_is_public(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reviews r
    where r.id = public.storage_business_id(object_name)
      and r.status = 'published'
      and public.is_business_public(r.business_id)
  )
$$;

-- Hidden reviews stay visible to the person who wrote them, the owner of
-- the business, and admins. security definer so the check does not depend
-- on whether the caller can see the review row.
create or replace function public.review_photo_can_read_private(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_review_author(public.storage_business_id(object_name))
    or public.is_admin()
    or exists (
      select 1
      from public.reviews r
      where r.id = public.storage_business_id(object_name)
        and public.owns_business(r.business_id)
    )
$$;

revoke all on function public.review_photo_is_public(text) from public;
revoke all on function public.review_photo_can_read_private(text) from public;
grant execute on function public.review_photo_is_public(text) to anon, authenticated;
grant execute on function public.review_photo_can_read_private(text) to authenticated;

update storage.buckets
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
where id = 'review-photos';

create policy "Review photos: public read published"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'review-photos'
    and public.review_photo_is_public(name)
  );

create policy "Review photos: author, owner or admin reads"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'review-photos'
    and public.review_photo_can_read_private(name)
  );
