import test from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  normalizeArabic,
  matchesQuery,
  SearchableDropdown,
  DropdownOption
} from '../src/components/common/SearchableDropdown';

test('Arabic Normalization: normalizes diacritics / tashkeel', () => {
  const withTashkeel = 'الْفِيزْيَاءُ التَّطْبِيقِيَّةُ';
  const expected = 'الفيزياء التطبيقيه';
  assert.strictEqual(normalizeArabic(withTashkeel), expected);
});

test('Arabic Normalization: harmonizes Alef variants (أ / إ / آ / ٱ)', () => {
  assert.strictEqual(normalizeArabic('أحمد'), 'احمد');
  assert.strictEqual(normalizeArabic('إبراهيم'), 'ابراهيم');
  assert.strictEqual(normalizeArabic('آثار'), 'اثار');
  assert.strictEqual(normalizeArabic('ٱستماع'), 'استماع');
});

test('Arabic Normalization: harmonizes Taa Marbuta (ة -> ه) and Ya (ى -> ي)', () => {
  assert.strictEqual(normalizeArabic('الوحدة الأولى'), 'الوحده الاولي');
  assert.strictEqual(normalizeArabic('مدرسة رقمية ذكية'), 'مدرسه رقميه ذكيه');
});

test('matchesQuery: matches Arabic terms regardless of spelling variations', () => {
  // Query with regular 'ا' matches target with 'أ'
  assert.strictEqual(matchesQuery('احياء', 'أحياء الصف الثالث الثانوي'), true);
  
  // Query without tashkeel matches target with tashkeel
  assert.strictEqual(matchesQuery('فيزياء', 'مقرر الْفِيزْيَاء الحديثة'), true);

  // Query with 'ه' matches target with 'ة'
  assert.strictEqual(matchesQuery('الوحده', 'الوحدة الرابعة: الكهرومغناطيسية'), true);

  // Query with 'ي' matches target with 'ى'
  assert.strictEqual(matchesQuery('الاولي', 'الوحدة الأولى'), true);

  // Non-matching query returns false
  assert.strictEqual(matchesQuery('كيمياء', 'فيزياء الصف العاشر'), false);
});

test('matchesQuery: matches across label, description, and badge', () => {
  assert.strictEqual(
    matchesQuery('نيوتن', 'قوانين الحركة', 'تطبيقات على قوانين نيوتن الثلاثة', 'ميكانيكا'),
    true
  );
  assert.strictEqual(
    matchesQuery('ميكانيكا', 'قوانين الحركة', 'تطبيقات شاملة', 'ميكانيكا'),
    true
  );
});

test('UI: SearchableDropdown renders placeholder when no value is provided', () => {
  const options: DropdownOption[] = [
    { value: 'ph10', label: 'فيزياء 10', badge: 'الصف العاشر' },
    { value: 'ch10', label: 'كيمياء 10', badge: 'الصف العاشر' }
  ];

  const markup = renderToStaticMarkup(
    React.createElement(SearchableDropdown, {
      options,
      value: '',
      onChange: () => {},
      placeholder: 'اختر المقرر الدراسي...',
      label: 'المقرر المنهاجي'
    })
  );

  assert.ok(markup.includes('اختر المقرر الدراسي...'), 'Placeholder should be rendered');
  assert.ok(markup.includes('المقرر المنهاجي'), 'Label should be rendered');
});

test('UI: SearchableDropdown renders selected option label and badge', () => {
  const options: DropdownOption[] = [
    { value: 'ph10', label: 'فيزياء الصف العاشر', badge: 'علمي', badgeColor: 'purple' },
    { value: 'ch10', label: 'كيمياء الصف العاشر', badge: 'علمي', badgeColor: 'emerald' }
  ];

  const markup = renderToStaticMarkup(
    React.createElement(SearchableDropdown, {
      options,
      value: 'ph10',
      onChange: () => {},
      label: 'المقرر'
    })
  );

  assert.ok(markup.includes('فيزياء الصف العاشر'), 'Selected option label must be displayed');
  assert.ok(markup.includes('علمي'), 'Option badge must be rendered');
  assert.ok(markup.includes('title="مسح الاختيار"'), 'Clear button must be present when value is selected');
});

test('UI: SearchableDropdown supports light and dark variants cleanly', () => {
  const options: DropdownOption[] = [
    { value: 'opt1', label: 'الخيار الأول' }
  ];

  const darkMarkup = renderToStaticMarkup(
    React.createElement(SearchableDropdown, {
      options,
      value: 'opt1',
      onChange: () => {},
      variant: 'dark'
    })
  );

  const lightMarkup = renderToStaticMarkup(
    React.createElement(SearchableDropdown, {
      options,
      value: 'opt1',
      onChange: () => {},
      variant: 'light'
    })
  );

  assert.ok(darkMarkup.includes('bg-slate-900'), 'Dark variant should use dark background');
  assert.ok(lightMarkup.includes('bg-white'), 'Light variant should use white background');
});
