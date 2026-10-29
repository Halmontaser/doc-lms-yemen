// LMS Yemen Chat & Contacts Constants and Presets
import { ContactItem, Conversation, ChatMessage } from './types';

export const QUICK_EMOJIS = ['🔥', '👏', '💡', '🎯', '📚', '💎', '⭐', '❤️', '👍'];

export const MESSAGE_REACTIONS = ['👍', '❤️', '💡', '🔥', '👏', '😂'];

export const MAX_VOICE_DURATION_SECONDS = 120; // 2 minutes max to preserve bandwidth
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB max upload

export const QUICK_REPLIES = [
  'السلام عليكم ورحمة الله وبركاته 🌿',
  'شكراً جزيلاً أستاذي، تم الفهم والتدوين ✍️',
  'هل يمكن تحديد موعد لجلسة المراجعة القادمة؟ ⏳',
  'أحسنت يا بطل! استمر في هذا التميز 🎯',
  'تم إكمال حل أسئلة الأتمتة الوزارية بنجاح 💎',
  'سأراجع معك مسألة التفاضل في أقرب وقت 📚'
];

export const CATEGORY_LABELS: Record<string, string> = {
  all: 'الكل',
  teachers: 'المعلمون المعتمدون',
  friends: 'الزملاء والأصدقاء',
  tutoring: 'جلسات التدريس الخصوصي',
  parents: 'أولياء الأمور',
  admin: 'إدارة المدرسة'
};

export const DEMO_CONTACTS: ContactItem[] = [
  {
    id: 'demo-teacher-01',
    full_name: 'أ. طه الصنعاني',
    role: 'teacher',
    specialization: 'الرياضيات والفيزياء (الثانوية العامة)',
    whatsapp_number: '+96777555444',
    is_online: true,
    category: 'teachers',
    bio: 'معلم أول فيزياء ورياضيات - معتمد لدى وزارة التربية بصنعاء',
    teacher_slug: 'taha-math'
  },
  {
    id: 'demo-teacher-02',
    full_name: 'أ. سمية العديني',
    role: 'teacher',
    specialization: 'اللغة الإنجليزية والأدب',
    whatsapp_number: '+967733445566',
    is_online: false,
    last_seen: 'منذ نصف ساعة',
    category: 'teachers',
    bio: 'خبيرة مناهج اللغة الإنجليزية للمرحلة الثانوية والأساسية',
    teacher_slug: 'somaya-english'
  },
  {
    id: 'demo-friend-01',
    full_name: 'محمد وضاح الخولاني',
    role: 'student',
    grade: 'ثالث ثانوي (علمي)',
    whatsapp_number: '+967711223344',
    is_online: true,
    category: 'friends',
    bio: 'متأهب لاختبارات الأتمتة الوزارية 🎯'
  },
  {
    id: 'demo-friend-02',
    full_name: 'سارة عبد الله الحاشدي',
    role: 'student',
    grade: 'ثالث ثانوي (علمي)',
    whatsapp_number: '+967771234567',
    is_online: false,
    last_seen: 'اليوم 09:15 ص',
    category: 'friends',
    bio: 'شغوفة بالكيمياء والأحياء 🧬'
  },
  {
    id: 'demo-admin-01',
    full_name: 'الإدارة المدرسية والدعم الأكاديمي',
    role: 'school_admin',
    school_name: 'المدرسة الرقمية الذكية',
    whatsapp_number: '+967772345678',
    is_online: true,
    category: 'admin',
    bio: 'الدعم التقني والتعليمي المستمر لجميع المدارس والطلاب'
  }
];

export const DEMO_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-demo-01',
    type: 'direct',
    title: 'أ. طه الصنعاني',
    last_message_text: 'أحسنت! خطوات حل مسألة المقذوفات دقيقة وممتازة 👏',
    last_message_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    unread_count: 1,
    is_pinned: true,
    participants: [
      {
        conversation_id: 'conv-demo-01',
        user_id: 'me',
        role: 'member'
      },
      {
        conversation_id: 'conv-demo-01',
        user_id: 'demo-teacher-01',
        role: 'member',
        profile: {
          id: 'demo-teacher-01',
          full_name: 'أ. طه الصنعاني',
          role: 'teacher',
          whatsapp_number: '+96777555444'
        }
      }
    ],
    other_participant: {
      conversation_id: 'conv-demo-01',
      user_id: 'demo-teacher-01',
      profile: {
        id: 'demo-teacher-01',
        full_name: 'أ. طه الصنعاني',
        role: 'teacher',
        whatsapp_number: '+96777555444'
      }
    }
  },
  {
    id: 'conv-demo-02',
    type: 'direct',
    title: 'محمد وضاح الخولاني',
    last_message_text: 'هل بدأت بحل نموذج الأتمتة لبنك الأسئلة رقم 3؟ 🎯',
    last_message_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    unread_count: 0,
    is_pinned: false,
    participants: [
      {
        conversation_id: 'conv-demo-02',
        user_id: 'me',
        role: 'member'
      },
      {
        conversation_id: 'conv-demo-02',
        user_id: 'demo-friend-01',
        role: 'member',
        profile: {
          id: 'demo-friend-01',
          full_name: 'محمد وضاح الخولاني',
          role: 'student',
          whatsapp_number: '+967711223344'
        }
      }
    ],
    other_participant: {
      conversation_id: 'conv-demo-02',
      user_id: 'demo-friend-01',
      profile: {
        id: 'demo-friend-01',
        full_name: 'محمد وضاح الخولاني',
        role: 'student',
        whatsapp_number: '+967711223344'
      }
    }
  }
];

export const DEMO_MESSAGES: Record<string, ChatMessage[]> = {
  'conv-demo-01': [
    {
      id: 'msg-01',
      conversation_id: 'conv-demo-01',
      sender_id: 'me',
      content: 'السلام عليكم أستاذ طه، أرسلت لك مسألة المقذوفات من اختبار الأتمتة الوزاري لمراجعتها.',
      type: 'text',
      is_read: true,
      created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
      status: 'read'
    },
    {
      id: 'msg-02',
      conversation_id: 'conv-demo-01',
      sender_id: 'demo-teacher-01',
      sender_name: 'أ. طه الصنعاني',
      content: 'وعليكم السلام ورحمة الله يا بطل. اطلعت عليها، النتيجة صحيحة وزاوية الإطلاق 45 درجة تعطي أقصى مدى أفقي.',
      type: 'text',
      is_read: true,
      created_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
      status: 'read'
    },
    {
      id: 'msg-03',
      conversation_id: 'conv-demo-01',
      sender_id: 'demo-teacher-01',
      sender_name: 'أ. طه الصنعاني',
      content: 'أحسنت! خطوات حل مسألة المقذوفات دقيقة وممتازة 👏',
      type: 'text',
      is_read: false,
      created_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
      status: 'delivered'
    }
  ],
  'conv-demo-02': [
    {
      id: 'msg-11',
      conversation_id: 'conv-demo-02',
      sender_id: 'demo-friend-01',
      sender_name: 'محمد وضاح الخولاني',
      content: 'السلام عليكم يا صديقي، كيف كانت دراسة وحدة الديناميكا الحرارية؟',
      type: 'text',
      is_read: true,
      created_at: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
      status: 'read'
    },
    {
      id: 'msg-12',
      conversation_id: 'conv-demo-02',
      sender_id: 'me',
      content: 'وعليكم السلام، ممتازة جداً واستخدمت المحاكاة التفاعلية لتجربة قانون بويل!',
      type: 'text',
      is_read: true,
      created_at: new Date(Date.now() - 1000 * 60 * 150).toISOString(),
      status: 'read'
    },
    {
      id: 'msg-13',
      conversation_id: 'conv-demo-02',
      sender_id: 'demo-friend-01',
      sender_name: 'محمد وضاح الخولاني',
      content: 'هل بدأت بحل نموذج الأتمتة لبنك الأسئلة رقم 3؟ 🎯',
      type: 'text',
      is_read: true,
      created_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
      status: 'read'
    }
  ]
};
