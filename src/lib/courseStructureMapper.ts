export const SLIM_STRUCTURE_MODULES_SELECT =
  'id, course_id, title, slug, order_index, img_url, metadata, lessons(id, module_id, title, slug, order_index, lesson_code:metadata->>lesson_code, start_page:metadata->>start_page, end_page:metadata->>end_page, icon:metadata->>icon, html_file_enabled:metadata->>html_file_enabled, lesson_html:metadata->>lesson_html, html_url:metadata->>html_url, ad_lesson_name:metadata->activity_data->>lesson_name, ad_start_page:metadata->activity_data->>start_page, ad_end_page:metadata->activity_data->>end_page)';

export interface MappedStructureLesson {
  id: string;
  lesson_name: string;
  lesson_code: string;
  start_page: number;
  end_page: number;
  order_index: number;
  icon?: string;
  html_url?: string;
}

/**
 * Maps a raw lesson row (supporting both slim PostgREST JSON-path aliases
 * and legacy full `metadata` objects) into the lightweight overview shape.
 */
export function mapStructureLesson(l: any, options?: { respectHtmlFlag?: boolean }): MappedStructureLesson {
  const meta = l?.metadata || {};
  const metaAd = meta.activity_data || {};

  const rawCode = l?.lesson_code ?? meta.lesson_code ?? '';
  const lessonCode = (l?.slug || rawCode || '').split('_').pop() || '';

  const startRaw = l?.start_page ?? meta.start_page ?? l?.ad_start_page ?? metaAd.start_page;
  const endRaw = l?.end_page ?? meta.end_page ?? l?.ad_end_page ?? metaAd.end_page;
  const startPage = Number(startRaw) || 1;
  const endPage = Number(endRaw) || 5;

  const lessonHtml = l?.lesson_html ?? meta.lesson_html ?? '';
  const htmlUrlRaw = l?.html_url ?? meta.html_url ?? '';
  const resolvedHtml = htmlUrlRaw || lessonHtml || '';

  let finalHtmlUrl = resolvedHtml;
  if (options?.respectHtmlFlag) {
    const rawEnabled = l?.html_file_enabled ?? meta.html_file_enabled;
    const isHtmlEnabled =
      rawEnabled !== undefined && rawEnabled !== null
        ? rawEnabled !== false && rawEnabled !== 'false' && rawEnabled !== 0 && rawEnabled !== '0'
        : Boolean(lessonHtml || htmlUrlRaw);
    finalHtmlUrl = isHtmlEnabled ? resolvedHtml : '';
  }

  return {
    id: l?.id,
    lesson_name: l?.title || l?.ad_lesson_name || metaAd.lesson_name || 'درس',
    lesson_code: lessonCode,
    start_page: startPage,
    end_page: endPage,
    order_index: l?.order_index ?? 0,
    ...(l?.icon ?? meta.icon ? { icon: l?.icon ?? meta.icon } : {}),
    ...(options?.respectHtmlFlag ? { html_url: finalHtmlUrl } : resolvedHtml ? { html_url: resolvedHtml } : {}),
  };
}
