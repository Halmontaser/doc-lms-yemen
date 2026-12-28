export interface RealLesson {
  id: string;
  title: string;
  code: string;
  startPage: number | null;
  endPage: number | null;
  htmlPath: string | null;
}

export interface RealUnit {
  id: string;
  title: string;
  code: string;
  lessons: RealLesson[];
}

export const REAL_PHY10 = {
  id: 'phy10',
  title: 'الفيزياء — الصف العاشر',
  grade: 'الصف العاشر',
  emoji: '⚛️',
  tint: 'rgba(14,165,233,0.15)',
  units: [
  {
    id: "phy10-u1",
    title: "الوحدة الأولى : علم الفيزياء والقياسات الفيزيائية",
    code: "u1",
    lessons: [
      {
        id: "phy10-u1l1",
        title: "علم الفيزياء",
        code: "u1l1",
        startPage: 9,
        endPage: 10,
        htmlPath: "10th/physical_10th/clean/phy10u1l1.html"
      },
      {
        id: "phy10-u1l2",
        title: "أهمية علم الفيزياء وعلاقته بالعلوم الأخرى",
        code: "u1l2",
        startPage: 11,
        endPage: 12,
        htmlPath: "10th/physical_10th/clean/phy10u1l2.html"
      },
      {
        id: "phy10-u1l3",
        title: "القياس وأنظمته",
        code: "u1l3",
        startPage: 13,
        endPage: 14,
        htmlPath: "10th/physical_10th/clean/phy10u1l3.html"
      },
      {
        id: "phy10-u1l4",
        title: "أدوات القياس",
        code: "u1l4",
        startPage: 15,
        endPage: 17,
        htmlPath: "10th/physical_10th/clean/phy10u1l4.html"
      },
      {
        id: "phy10-u1l5",
        title: "الكميات الفيزيائية",
        code: "u1l5",
        startPage: 18,
        endPage: 22,
        htmlPath: null
      },
      {
        id: "phy10-u1l6",
        title: "الكميات القياسية والكميات المتجهة",
        code: "u1l6",
        startPage: 23,
        endPage: 31,
        htmlPath: null
      }
    ]
  },
  {
    id: "phy10-u2",
    title: "الوحدة الثانية : الحركة على خط مستقيم",
    code: "u2",
    lessons: [
      {
        id: "phy10-u2l1",
        title: "الإزاحة",
        code: "u2l1",
        startPage: 35,
        endPage: 35,
        htmlPath: null
      },
      {
        id: "phy10-u2l2",
        title: "السرعة",
        code: "u2l2",
        startPage: 36,
        endPage: 42,
        htmlPath: null
      },
      {
        id: "phy10-u2l3",
        title: "معادلات الحركة على خط مستقيم بعجلة منتظمة (ثابتة)",
        code: "u2l3",
        startPage: 43,
        endPage: 44,
        htmlPath: null
      },
      {
        id: "phy10-u2l4",
        title: "السقوط الحر",
        code: "u2l4",
        startPage: 45,
        endPage: 47,
        htmlPath: null
      },
      {
        id: "phy10-u2l5",
        title: "قوانين نيوتن للحركة",
        code: "u2l5",
        startPage: 48,
        endPage: 57,
        htmlPath: null
      }
    ]
  },
  {
    id: "phy10-u3",
    title: "الوحدة الثالثة : خواص المواد الصلبة والموائع",
    code: "u3",
    lessons: [
      {
        id: "phy10-u3l1",
        title: "النظرية الحركية الجزيئية",
        code: "u3l1",
        startPage: 63,
        endPage: 66,
        htmlPath: "10th/physical_10th/clean/phy10u3l1.html"
      },
      {
        id: "phy10-u3l2",
        title: "المرونة في الأجسام الصلبة",
        code: "u3l2",
        startPage: 67,
        endPage: 73,
        htmlPath: "10th/physical_10th/clean/phy10u3l2.html"
      },
      {
        id: "phy10-u3l3",
        title: "خواص الموائع الساكنة",
        code: "u3l3",
        startPage: 74,
        endPage: 76,
        htmlPath: "10th/physical_10th/clean/phy10u3l3.html"
      },
      {
        id: "phy10-u3l4",
        title: "الضغط في السوائل",
        code: "u3l4",
        startPage: 77,
        endPage: 78,
        htmlPath: "10th/physical_10th/clean/phy10u3l4.html"
      },
      {
        id: "phy10-u3l5",
        title: "الضغط الجوي",
        code: "u3l5",
        startPage: 79,
        endPage: 80,
        htmlPath: "10th/physical_10th/clean/phy10u3l5.html"
      },
      {
        id: "phy10-u3l6",
        title: "قاعدة أرشميدس وقانون الطفو",
        code: "u3l6",
        startPage: 81,
        endPage: 82,
        htmlPath: "10th/physical_10th/clean/phy10u3l6.html"
      }
    ]
  },
  {
    id: "phy10-u4",
    title: "الوحدة الرابعة : الشغل والقدرة والطاقة",
    code: "u4",
    lessons: [
      {
        id: "phy10-u4l1",
        title: "الشغل",
        code: "u4l1",
        startPage: 86,
        endPage: 92,
        htmlPath: "10th/physical_10th/clean/phy10u4l1.html"
      },
      {
        id: "phy10-u4l2",
        title: "القدرة",
        code: "u4l2",
        startPage: 93,
        endPage: 95,
        htmlPath: "10th/physical_10th/clean/phy10u4l2.html"
      },
      {
        id: "phy10-u4l3",
        title: "الشغل والطاقة",
        code: "u4l3",
        startPage: 96,
        endPage: 102,
        htmlPath: "10th/physical_10th/clean/phy10u4l3.html"
      },
      {
        id: "phy10-u4l4",
        title: "مبدأ حفظ الطاقة",
        code: "u4l4",
        startPage: 103,
        endPage: 108,
        htmlPath: "10th/physical_10th/clean/phy10u4l4.html"
      },
      {
        id: "phy10-u4l5",
        title: "الدفع وكمية التحرك والتصادم",
        code: "u4l5",
        startPage: 109,
        endPage: 109,
        htmlPath: "10th/physical_10th/clean/phy10u4l5.html"
      }
    ]
  },
  {
    id: "phy10-u5",
    title: "الوحدة الخامسة : الكهرباء الساكنة",
    code: "u5",
    lessons: [
      {
        id: "phy10-u5l1",
        title: "المجال الكهربائي",
        code: "u5l1",
        startPage: 119,
        endPage: 121,
        htmlPath: "10th/physical_10th/clean/phy10u5l1.html"
      },
      {
        id: "phy10-u5l2",
        title: "الجهد الكهربائي",
        code: "u5l2",
        startPage: 122,
        endPage: 126,
        htmlPath: "10th/physical_10th/clean/phy10u5l2.html"
      },
      {
        id: "phy10-u5l3",
        title: "السعة الكهربائية والمكثفات",
        code: "u5l3",
        startPage: 127,
        endPage: 128,
        htmlPath: "10th/physical_10th/clean/phy10u5l3.html"
      },
      {
        id: "phy10-u5l4",
        title: "المكثف الكهربائي",
        code: "u5l4",
        startPage: 129,
        endPage: 131,
        htmlPath: "10th/physical_10th/clean/phy10u5l4.html"
      },
      {
        id: "phy10-u5l5",
        title: "طرق توصيل المكثفات في الدوائر الكهربائية",
        code: "u5l5",
        startPage: 132,
        endPage: 134,
        htmlPath: "10th/physical_10th/clean/phy10u5l5.html"
      }
    ]
  },
  {
    id: "phy10-u6",
    title: "الوحدة السادسة : التيار الكهربائي",
    code: "u6",
    lessons: [
      {
        id: "phy10-u6l1",
        title: "التيار الكهربائي",
        code: "u6l1",
        startPage: 141,
        endPage: 145,
        htmlPath: "10th/physical_10th/clean/phy10u6l1.html"
      },
      {
        id: "phy10-u6l2",
        title: "المقاومة الكهربائية",
        code: "u6l2",
        startPage: 146,
        endPage: 149,
        htmlPath: "10th/physical_10th/clean/phy10u6l2.html"
      },
      {
        id: "phy10-u6l3",
        title: "الأعمدة الكهربائية",
        code: "u6l3",
        startPage: 150,
        endPage: 154,
        htmlPath: "10th/physical_10th/clean/phy10u6l3.html"
      }
    ]
  },
  {
    id: "phy10-u7",
    title: "الوحدة السابعة : القياسات الحرارية",
    code: "u7",
    lessons: [
      {
        id: "phy10-u7l1",
        title: "الحرارة",
        code: "u7l1",
        startPage: 160,
        endPage: 167,
        htmlPath: "10th/physical_10th/clean/phy10u7l1.html"
      },
      {
        id: "phy10-u7l2",
        title: "الحرارة النوعية للمادة",
        code: "u7l2",
        startPage: 168,
        endPage: 169,
        htmlPath: "10th/physical_10th/clean/phy10u7l2.html"
      },
      {
        id: "phy10-u7l3",
        title: "السعة الحرارية للجسم وعلاقتها بالحرارة النوعية لمادة الجسم",
        code: "u7l3",
        startPage: 170,
        endPage: 170,
        htmlPath: null
      },
      {
        id: "phy10-u7l4",
        title: "تفسير انتقال الحرارة في الأوساط المختلفة",
        code: "u7l4",
        startPage: 171,
        endPage: 173,
        htmlPath: null
      }
    ]
  },
  {
    id: "phy10-u8",
    title: "الوحدة الثامنة : أثر الحرارة على الأجسام",
    code: "u8",
    lessons: [
      {
        id: "phy10-u8l1",
        title: "الأجسام تتمدد بالحرارة وتنكمش بالبرودة",
        code: "u8l1",
        startPage: 179,
        endPage: 179,
        htmlPath: "10th/physical_10th/clean/phy10u8l1.html"
      },
      {
        id: "phy10-u8l2",
        title: "التمدد الطولي للأجسام الصلبة",
        code: "u8l2",
        startPage: 180,
        endPage: 181,
        htmlPath: "10th/physical_10th/clean/phy10u8l2.html"
      },
      {
        id: "phy10-u8l3",
        title: "التمدد الحجمي للأجسام",
        code: "u8l3",
        startPage: 182,
        endPage: 182,
        htmlPath: "10th/physical_10th/clean/phy10u8l3.html"
      },
      {
        id: "phy10-u8l4",
        title: "العلاقة بين معاملي التمدد الطولي والحجمي للجسم",
        code: "u8l4",
        startPage: 183,
        endPage: 183,
        htmlPath: "10th/physical_10th/clean/phy10u8l4.html"
      },
      {
        id: "phy10-u8l5",
        title: "تمدد السوائل",
        code: "u8l5",
        startPage: 184,
        endPage: 186,
        htmlPath: null
      },
      {
        id: "phy10-u8l6",
        title: "تمدد الغازات",
        code: "u8l6",
        startPage: 187,
        endPage: 191,
        htmlPath: null
      }
    ]
  }
] as RealUnit[],
};

export function findRealLesson(lessonId: string): RealLesson | null {
  for (const unit of REAL_PHY10.units) {
    const lesson = unit.lessons.find((l) => l.id === lessonId);
    if (lesson) return lesson;
  }
  return null;
}
