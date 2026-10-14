import { Post, Comment, FriendshipRecord } from './types';

export const getBadge = (name: string): string => {
  const badges = ['🚀 مستكشف', '⭐ نجم ساطع', '💡 عبقري', '🎨 فنان مبدع', '🦸‍♂️ بطل خارق', '🏆 متفوق'];
  return badges[(name?.length || 0) % badges.length];
};

export const getAvatarColor = (name: string): string => {
  const colors = [
    'bg-gradient-to-br from-pink-400 to-rose-500 text-white',
    'bg-gradient-to-br from-violet-400 to-purple-500 text-white',
    'bg-gradient-to-br from-sky-400 to-blue-500 text-white',
    'bg-gradient-to-br from-emerald-400 to-teal-500 text-white',
    'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
  ];
  return colors[(name?.length || 0) % colors.length];
};

export const SUBJECT_OPTIONS = [
  { label: 'عام', icon: '🌟' },
  { label: 'رياضيات', icon: '📐' },
  { label: 'علوم', icon: '🔬' },
  { label: 'لغة عربية', icon: '📖' },
  { label: 'لغة إنجليزية', icon: '🔤' },
  { label: 'فيزياء', icon: '⚡' },
  { label: 'كيمياء', icon: '🧪' },
  { label: 'أحياء', icon: '🧬' },
  { label: 'قرآن وإسلامية', icon: '🕌' },
  { label: 'اجتماعيات', icon: '🌍' },
  { label: 'حاسوب وتكنولوجيا', icon: '💻' }
];

export const RESOURCE_TYPES = [
  { label: 'ملخص دراسي', icon: '📑' },
  { label: 'نموذج اختبار ومراجعة', icon: '📝' },
  { label: 'شرح فيديو', icon: '🎥' },
  { label: 'كتاب أو ملف PDF', icon: '📕' },
  { label: 'رابط وموقع تعليمي', icon: '🌐' }
];

export const DEFAULT_DEMO_POSTS: Post[] = [
  {
    id: 'demo-post-1',
    user_id: 'demo-teacher-1',
    tenant_id: null,
    content: 'ملخص شامل في مادة الرياضيات للثانوية العامة (التفاضل والتكامل وقواعد الاشتقاق الهامة). يساعدكم في المراجعة السريعة وحل المسائل الصعبة بكل سهولة! بالتوفيق لجميع الأبطال 📐✨',
    type: 'resource',
    metadata: {
      subject: 'رياضيات',
      resource_type: 'ملخص دراسي',
      link: 'https://drive.google.com',
      link_title: 'ملخص الرياضيات والتفاضل والتكامل 2025'
    },
    is_public: true,
    created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    updated_at: new Date().toISOString(),
    author_name: 'أستاذ أحمد الكندي',
    likes_count: 14,
    comments_count: 2,
    is_liked: false
  },
  {
    id: 'demo-post-2',
    user_id: 'demo-student-1',
    tenant_id: null,
    content: 'نماذج اختبارات وزارية سابقة في مادة الفيزياء والكيمياء للقسم العلمي مع نماذج الإجابات النموذجية 📝. مفيدة جداً للاستعداد للاختبارات النهائية.',
    type: 'resource',
    metadata: {
      subject: 'فيزياء',
      resource_type: 'نموذج اختبار ومراجعة',
      link: 'https://t.me/yemen_exams',
      link_title: 'بنك أسئلة ونماذج الفيزياء الوزارية'
    },
    is_public: true,
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    updated_at: new Date().toISOString(),
    author_name: 'سارة المنصوري',
    likes_count: 28,
    comments_count: 1,
    is_liked: true
  },
  {
    id: 'demo-post-3',
    user_id: 'demo-student-2',
    tenant_id: null,
    content: 'أهلاً بزملائي وأبطال اليمن في منصة المنهج التفاعلي! 🇾🇪✨ أكملت اليوم الوحدة الأولى في اللغة الإنجليزية وحصلت على وسام المستكشف 🚀. من يشاركني تحدي اليوم؟',
    type: 'social',
    metadata: {},
    is_public: true,
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    updated_at: new Date().toISOString(),
    author_name: 'عمر اليافعي',
    likes_count: 19,
    comments_count: 0,
    is_liked: false
  }
];

export const DEFAULT_DEMO_REQUESTS: FriendshipRecord[] = [
  {
    id: 'demo-req-1',
    user_id: 'demo-peer-1',
    friend_id: 'current-user',
    status: 'pending',
    profiles: {
      id: 'demo-peer-1',
      full_name: 'أسامة الحضرمي',
      avatar_url: null,
      role: 'student'
    }
  }
];

export const DEFAULT_DEMO_FRIENDS: FriendshipRecord[] = [
  {
    id: 'demo-friend-1',
    user_id: 'current-user',
    friend_id: 'demo-friend-peer',
    status: 'accepted',
    profiles: {
      id: 'demo-friend-peer',
      full_name: 'فاطمة باعباد',
      avatar_url: null,
      role: 'student'
    }
  }
];

export const DEMO_SAMPLE_USERS = [
  { id: 'user-sample-1', full_name: 'محمد عبدالله الصنعاني', role: 'student', avatar_url: null },
  { id: 'user-sample-2', full_name: 'ريم طارق العدني', role: 'student', avatar_url: null },
  { id: 'user-sample-3', full_name: 'خالد ناصر التعزي', role: 'student', avatar_url: null },
  { id: 'user-sample-4', full_name: 'منى صادق الحبيشي', role: 'student', avatar_url: null }
];

export const DEFAULT_DEMO_COMMENTS: Record<string, Comment[]> = {
  'demo-post-1': [
    {
      id: 'comment-1',
      post_id: 'demo-post-1',
      user_id: 'demo-user-c1',
      content: 'جزاك الله خيراً يا أستاذ، ملخص رائع ومرتب جداً! 👏',
      created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      profiles: { full_name: 'أنس الوادعي', avatar_url: '' } as any
    },
    {
      id: 'comment-2',
      post_id: 'demo-post-1',
      user_id: 'demo-user-c2',
      content: 'تم تحميل الملف، الشرح فيه واضح جداً ومباشر. شكراً جزيلاً! 🌟',
      created_at: new Date(Date.now() - 3600000).toISOString(),
      profiles: { full_name: 'مروى خالد', avatar_url: '' } as any
    }
  ],
  'demo-post-2': [
    {
      id: 'comment-3',
      post_id: 'demo-post-2',
      user_id: 'demo-user-c3',
      content: 'نماذج ممتازة ومطابقة للمواصفات الوزارية، بالتوفيق للجميع! 💯',
      created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
      profiles: { full_name: 'بسام القدسي', avatar_url: '' } as any
    }
  ]
};
