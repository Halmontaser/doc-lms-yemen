import test from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  Input,
  Modal,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  ToastBanner,
} from '../src/components/ui';

test('Fluent Button: renders primary variant with tactile touch target and gradient', () => {
  const html = renderToStaticMarkup(
    <Button variant="primary" size="md">
      ابدأ الدرس الآن
    </Button>
  );

  assert.ok(html.includes('ابدأ الدرس الآن'), 'Renders button label in Arabic');
  assert.ok(html.includes('min-h-[44px]'), 'Meets WCAG / iOS 44px minimum touch target size');
  assert.ok(html.includes('from-sky-500'), 'Includes Fluent Ocean gradient');
  assert.ok(html.includes('rounded-xl'), 'Applies Fluent rounded corner token');
  assert.ok(html.includes('cursor-pointer'), 'Applies cursor pointer');
});

test('Fluent Button: loading state applies aria-busy and disables interaction', () => {
  const html = renderToStaticMarkup(
    <Button variant="gold" isLoading>
      جاري الحفظ...
    </Button>
  );

  assert.ok(html.includes('aria-busy="true"'), 'Sets aria-busy attribute for screen readers');
  assert.ok(html.includes('disabled=""'), 'Button is disabled during loading');
  assert.ok(html.includes('animate-spin'), 'Renders animated SVG spinner');
});

test('Fluent Button: renders gold CTA variant for achievement and points flow', () => {
  const html = renderToStaticMarkup(
    <Button variant="gold" size="lg">
      استبدال النقاط
    </Button>
  );

  assert.ok(html.includes('from-amber-400'), 'Includes Fluent Gold achievement gradient');
  assert.ok(html.includes('text-slate-950'), 'Ensures high-contrast dark text over gold');
});

test('Fluent Card: renders acrylic hierarchy with title and content', () => {
  const html = renderToStaticMarkup(
    <Card variant="interactive">
      <CardHeader>
        <CardTitle>مقرر النحو والصرف</CardTitle>
        <CardDescription>الصف الثالث الثانوي - الفصل الدراسي الأول</CardDescription>
      </CardHeader>
      <CardContent>
        <p>12 وحدة تعليمية و 45 اختبار تجريبي</p>
      </CardContent>
      <CardFooter>
        <span>التقدم: 80%</span>
      </CardFooter>
    </Card>
  );

  assert.ok(html.includes('مقرر النحو والصرف'), 'Renders CardTitle');
  assert.ok(html.includes('backdrop-blur-xl'), 'Applies Fluent acrylic backdrop blur');
  assert.ok(html.includes('hover:border-sky-500/40'), 'Includes interactive hover highlight');
  assert.ok(html.includes('rounded-2xl'), 'Uses smooth rounded card boundary');
});

test('Fluent Badge: renders status pill with dot indicator', () => {
  const html = renderToStaticMarkup(
    <Badge variant="emerald" dot pulseDot>
      درس مكتمل
    </Badge>
  );

  assert.ok(html.includes('درس مكتمل'), 'Renders badge label');
  assert.ok(html.includes('bg-emerald-400'), 'Renders emerald dot');
  assert.ok(html.includes('animate-ping'), 'Applies pulse animation on live dot');
  assert.ok(html.includes('rounded-full'), 'Renders pill geometry');
});

test('Fluent Input: binds label, helper, and accessible error states', () => {
  const html = renderToStaticMarkup(
    <Input
      label="اسم الطالب"
      id="student-name"
      error="هذا الحقل مطلوب لإتمام التسجيل"
      defaultValue="علي"
    />
  );

  assert.ok(html.includes('for="student-name"'), 'Associates label with input');
  assert.ok(html.includes('aria-invalid="true"'), 'Sets aria-invalid on error');
  assert.ok(html.includes('role="alert"'), 'Accessible alert role on error message');
  assert.ok(html.includes('هذا الحقل مطلوب'), 'Displays Arabic error message');
  assert.ok(html.includes('min-h-[44px]'), 'Accessible touch height for form controls');
});

test('Fluent Modal: renders accessible dialog when open and hides when closed', () => {
  const closedHtml = renderToStaticMarkup(
    <Modal isOpen={false} onClose={() => {}}>
      <p>محتوى مخفي</p>
    </Modal>
  );
  assert.strictEqual(closedHtml, '', 'Renders nothing when isOpen is false');

  const openHtml = renderToStaticMarkup(
    <Modal isOpen={true} onClose={() => {}} title="تأكيد الاشتراك" description="باقة المدرسة الرقمية">
      <p>تفاصيل الاشتراك</p>
    </Modal>
  );
  assert.ok(openHtml.includes('role="dialog"'), 'Applies accessible dialog role');
  assert.ok(openHtml.includes('aria-modal="true"'), 'Sets aria-modal="true"');
  assert.ok(openHtml.includes('تأكيد الاشتراك'), 'Renders modal title');
  assert.ok(openHtml.includes('backdrop-blur-md'), 'Renders acrylic backdrop blur');
  assert.ok(openHtml.includes('aria-label="إغلاق النافذة"'), 'Accessible close button label');
});

test('Fluent Tabs: adheres to W3C APG Tablist and Tab roles', () => {
  const html = renderToStaticMarkup(
    <Tabs value="courses" onValueChange={() => {}}>
      <TabsList>
        <TabsTrigger value="courses">المقررات</TabsTrigger>
        <TabsTrigger value="exams">الاختبارات</TabsTrigger>
      </TabsList>
      <TabsContent value="courses">
        <div>قائمة المقررات</div>
      </TabsContent>
      <TabsContent value="exams">
        <div>قائمة الاختبارات</div>
      </TabsContent>
    </Tabs>
  );

  assert.ok(html.includes('role="tablist"'), 'Renders tablist container');
  assert.ok(html.includes('role="tab"'), 'Renders tab triggers');
  assert.ok(html.includes('aria-selected="true"'), 'Marks active tab as selected');
  assert.ok(html.includes('aria-selected="false"'), 'Marks inactive tab as unselected');
  assert.ok(html.includes('role="tabpanel"'), 'Renders active tab panel');
  assert.ok(html.includes('قائمة المقررات'), 'Displays content for active tab');
  assert.ok(!html.includes('قائمة الاختبارات'), 'Hides inactive tabpanel content');
});

test('Fluent ToastBanner: renders semantic alert and status banners', () => {
  const errorHtml = renderToStaticMarkup(
    <ToastBanner variant="error" title="فشل الاتصال" message="يرجى التحقق من اتصال الإنترنت" />
  );
  assert.ok(errorHtml.includes('role="alert"'), 'Error banner uses role="alert"');
  assert.ok(errorHtml.includes('فشل الاتصال'), 'Renders error title');

  const successHtml = renderToStaticMarkup(
    <ToastBanner variant="success" message="تم إكمال الوحدة التعليمية بنجاح!" />
  );
  assert.ok(successHtml.includes('role="status"'), 'Success banner uses role="status"');
  assert.ok(successHtml.includes('تم إكمال الوحدة'), 'Renders success message');
});
