import { createClient } from '@supabase/supabase-js'

const getSupabaseConfig = () => {
  const isBrowser = typeof window !== 'undefined';
  
  // Use explicit import.meta.env for Vite static replacement in the browser
  let url = '';
  let key = '';
  
  if (isBrowser) {
    // @ts-ignore
    url = import.meta.env.VITE_SUPABASE_URL || '';
    // @ts-ignore
    key = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_KEY || '';
  } else {
    // Backend/Node usage
    const processEnv = typeof process !== 'undefined' ? process.env : {};
    url = processEnv.VITE_SUPABASE_URL || '';
    key = processEnv.VITE_SUPABASE_ANON_KEY || processEnv.VITE_SUPABASE_KEY || '';
  }
  
  // Default fallback values
  const defaultUrl = 'https://okpruwomwojoshrbdewg.supabase.co';
  const defaultKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTExMDQsImV4cCI6MjA5MDcyNzEwNH0.x-UTV2Ex0Q6CdZGOE044tN0fJR0-dt2qEzCM4ONahg0';
  
  const finalUrl = (url && url.startsWith('http')) ? url : defaultUrl;
  const finalKey = key || defaultKey;
  
  return { finalUrl, finalKey };
};

const { finalUrl, finalKey } = getSupabaseConfig();
export const supabase = createClient(finalUrl, finalKey);

export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  role: 'student' | 'parent' | 'teacher' | 'school_admin' | 'super_admin' | 'supervisor' | null;
  grade: string | null;
  city: string | null;
  address: string | null;
  school_name: string | null;
  parent_id: string | null;
  referral_code?: string | null;
  is_pioneer?: boolean | null;
  pioneer_number?: number | null;
};

export type Tenant = {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  created_at: string;
  status?: 'active' | 'pending' | 'deactivated';
};

export type Membership = {
  id: string;
  user_id: string;
  tenant_id: string;
  role: 'super_admin' | 'school_admin' | 'teacher' | 'student' | 'parent' | 'supervisor';
  tenants: Tenant;
};

export type Notification = {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  link?: string;
  created_at: string;
};

export type XApiStatement = {
  id: string;
  user_id: string;
  tenant_id?: string;
  verb: 'start' | 'end' | 'score' | 'store';
  activity_id: string;
  activity_type?: string;
  score?: number;
  max_score?: number;
  success?: boolean;
  completion?: boolean;
  duration?: string;
  metadata: any;
  is_public: boolean;
  created_at: string;
};

export type Post = {
  id: string;
  user_id: string;
  tenant_id: string | null;
  content: string;
  type: 'social' | 'resource' | 'news';
  metadata: any;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  author_name?: string;
  author_avatar?: string;
  comments_count?: number;
  likes_count?: number;
  is_liked?: boolean;
};

export type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: Profile;
};

export type Friendship = {
  id: string;
  user_id: string;
  friend_id: string;
  status: 'pending' | 'accepted' | 'blocked';
  created_at: string;
  updated_at: string;
  profiles?: Profile;
};
