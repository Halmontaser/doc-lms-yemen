import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Endpoint for DeepTutor to get the text of a lesson at a specific offset.
 */
export default async function handler(req: any, res: any) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { lessonId, pageOffset } = req.query;

    if (!lessonId) {
        return res.status(400).json({ error: 'Missing lessonId parameter' });
    }

    try {
        let query = supabase.from('lesson_texts').select('id, physical_page_offset, content').eq('id', lessonId);
        
        if (pageOffset) {
            query = query.eq('physical_page_offset', parseInt(pageOffset, 10));
        }

        const { data, error } = await query.single();

        if (error || !data) {
            return res.status(404).json({ error: 'Lesson text or offset not found' });
        }

        // Return the section block text for DeepTutor
        return res.status(200).json({
            lessonId: data.id,
            pageOffset: data.physical_page_offset,
            text: data.content || ''
        });

    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}
