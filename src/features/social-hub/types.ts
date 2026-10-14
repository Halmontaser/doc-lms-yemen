import { Post, Comment } from '../../lib/supabase';

export type { Post, Comment };

export type SocialTab = 'feed' | 'resources' | 'news' | 'friends';

export interface ToastNotification {
  text: string;
  type: 'success' | 'error' | 'info';
}

export interface NewPostState {
  content: string;
  type: 'social' | 'resource' | 'news';
  isPublic: boolean;
  linkUrl: string;
  linkTitle: string;
  subject: string;
  resourceType: string;
  imageFile?: File | null;
}

export interface FriendshipProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role: string;
}

export interface FriendshipRecord {
  id: string;
  user_id: string;
  friend_id: string;
  status: 'pending' | 'accepted';
  profiles?: FriendshipProfile;
}
