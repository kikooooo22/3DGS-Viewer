-- 1. Allow authenticated users to upload files to the "scenes" bucket
create policy "Give users access to own folder" on storage.objects
  for insert with check (
    bucket_id = 'scenes' 
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- 2. Allow anyone to view/read the scenes (so clients can download)
create policy "Allow public viewing of scenes" on storage.objects
  for select using ( bucket_id = 'scenes' );

-- 3. Allow users to update their own files
create policy "Allow users to update own files" on storage.objects
  for update using (
    bucket_id = 'scenes' 
    and auth.uid()::text = (storage.foldername(name))[1]
  );
  
-- 4. Allow users to delete their own files
create policy "Allow users to delete own files" on storage.objects
  for delete using (
    bucket_id = 'scenes' 
    and auth.uid()::text = (storage.foldername(name))[1]
  );
