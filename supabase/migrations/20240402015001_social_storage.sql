-- Create a new storage bucket for social media uploads
INSERT INTO storage.buckets (id, name, public) VALUES ('social_media', 'social_media', true);

-- Policy to allow anyone to read the files
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING ( bucket_id = 'social_media' );

-- Policy to allow authenticated users to upload files
CREATE POLICY "Auth Users Upload"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'social_media' AND auth.role() = 'authenticated'
);

-- Policy to allow users to delete their own files
CREATE POLICY "Users Delete Own Files"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'social_media' AND auth.uid() = owner
);
