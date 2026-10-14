-- 1. Backfill existing profiles with a unique referral code
UPDATE public.profiles 
SET referral_code = 'YEMEN-' || UPPER(SUBSTRING(MD5(id::text || now()::text) FROM 1 FOR 6))
WHERE referral_code IS NULL;

-- 2. Update handle_new_user trigger to always generate a referral code for new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  new_referral_code TEXT;
BEGIN
  -- Generate a random referral code: YEMEN-XXXXXX
  new_referral_code := 'YEMEN-' || UPPER(SUBSTRING(MD5(new.id::text || now()::text) FROM 1 FOR 6));

  INSERT INTO public.profiles (id, full_name, avatar_url, username, referral_code)
  VALUES (
    new.id, 
    new.raw_user_meta_data->>'full_name', 
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'username',
    new_referral_code
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
