-- Migration: Settings Features
-- This migration adds:
-- 1. Storage bucket for avatars
-- 2. RLS policies for avatar storage
-- 3. Function to delete user account

-- =====================================================
-- 1. CREATE AVATARS STORAGE BUCKET
-- =====================================================
-- Note: Run this in Supabase Dashboard > Storage > Create bucket
-- Or use the SQL below (requires service role permissions)

-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES (
--   'avatars',
--   'avatars',
--   true,
--   2097152, -- 2MB
--   ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
-- );

-- =====================================================
-- 2. STORAGE RLS POLICIES FOR AVATARS
-- =====================================================

-- Allow users to upload their own avatar
CREATE POLICY "Users can upload own avatar"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'avatars' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to update their own avatar
CREATE POLICY "Users can update own avatar"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'avatars' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete their own avatar
CREATE POLICY "Users can delete own avatar"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'avatars' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow public read access to avatars
CREATE POLICY "Avatars are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

-- =====================================================
-- 3. DELETE USER ACCOUNT FUNCTION
-- =====================================================
-- This function deletes the current user's account
-- It uses SECURITY DEFINER to run with elevated privileges
-- The CASCADE on foreign keys will automatically delete all user data

CREATE OR REPLACE FUNCTION delete_user_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id uuid;
BEGIN
  -- Get the current user's ID
  current_user_id := auth.uid();

  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Delete the user from auth.users
  -- This will cascade to all related tables due to foreign key constraints
  DELETE FROM auth.users WHERE id = current_user_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION delete_user_account() TO authenticated;

-- =====================================================
-- NOTES:
-- =====================================================
--
-- To create the avatars bucket manually via Supabase Dashboard:
-- 1. Go to Storage in the Supabase Dashboard
-- 2. Click "New bucket"
-- 3. Name: avatars
-- 4. Public bucket: Yes
-- 5. File size limit: 2MB
-- 6. Allowed MIME types: image/jpeg, image/png, image/gif, image/webp
--
-- The storage policies above will be applied automatically when you run this migration.
-- If you get errors about existing policies, you may need to drop them first:
-- DROP POLICY IF EXISTS "Users can upload own avatar" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can delete own avatar" ON storage.objects;
-- DROP POLICY IF EXISTS "Avatars are publicly accessible" ON storage.objects;
