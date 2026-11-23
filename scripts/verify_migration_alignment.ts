import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import * as fs from 'fs';
import * as path from 'path';
import csv from 'csv-parser';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

async function loadOffsets(csvPath: string) {
    const offsets: Record<string, number> = {};
    return new Promise<Record<string, number>>((resolve, reject) => {
        if (!fs.existsSync(csvPath)) {
            resolve(offsets);
            return;
        }
        fs.createReadStream(csvPath)
            .pipe(csv())
            .on('data', (row) => {
                if (row.Subject_Code && row.Start_Page_Offset) {
                    offsets[row.Subject_Code] = parseInt(row.Start_Page_Offset, 10);
                }
            })
            .on('end', () => resolve(offsets))
            .on('error', reject);
    });
}

async function verifyDatabase(dbPath: string, courseCode: string, offsets: Record<string, number>, errorsRecord: any[]) {
    console.log(`\n--- Verifying Course: ${courseCode} ---`);
    const db = await open({
        filename: dbPath,
        driver: sqlite3.Database
    });

    const baseOffset = offsets[courseCode] || 0;
    const firstPageRow = await db.get('SELECT page_number FROM pages ORDER BY page_number ASC LIMIT 1');
    const firstPageNumber = firstPageRow ? firstPageRow.page_number : 1;
    const offsetCorrection = baseOffset > 0 ? baseOffset - firstPageNumber : 0;

    const lessons = await db.all('SELECT * FROM lessons');
    
    for (const lesson of lessons) {
        const pages = await db.all('SELECT * FROM pages WHERE lesson_id = ?', [lesson.id]);
        
        for (const page of pages) {
            const expectedOffset = (page.page_number || 0) + offsetCorrection;
            
            // Fetch from new lesson_texts table
            const { data: textRecord, error: txtError } = await supabase
                .from('lesson_texts')
                .select('*')
                .eq('id', page.id)
                .single();

            let isAligned = true;

            // Image file check (using the page's r2_url)
            const pageImageUrl = page.r2_url;
            if (pageImageUrl) {
                // E.g., adb10p1/u1/l1/page-11-w{width}.webp -> coursesimgages/adb10p1/u1/l1/page-11-w{width}.webp
                // Just checking if the base folder/file exists might be tricky due to {width}, but we log it
                const localImgPath = `./coursesimgages/${pageImageUrl}`;
                // Since it might contain {width}, we can check if the directory exists
                const localImgDir = path.dirname(localImgPath);
                if (!fs.existsSync(localImgDir)) {
                    console.warn(`⚠️ Page image directory not found locally in coursesimgages: ${localImgDir}`);
                    errorsRecord.push({ pageId: page.id, course: courseCode, type: 'missing_image_dir', imagePath: localImgDir });
                    isAligned = false;
                }
            }

            // Text Alignment Check (ocr_text)
            const legacyText = page.ocr_text || '';
            const spText = textRecord?.content || '';
            
            if (txtError || !textRecord) {
                 console.error(`❌ Lesson Text ${page.id} not found in lesson_texts table!`);
                 errorsRecord.push({ pageId: page.id, course: courseCode, type: 'missing_in_lesson_texts' });
                 isAligned = false;
            } else if (legacyText !== spText) {
                console.error(`❌ Text Alignment Error for ${page.id}: OCR text does not match.`);
                errorsRecord.push({ pageId: page.id, course: courseCode, type: 'text_mismatch' });
                isAligned = false;
            } else if (textRecord.physical_page_offset !== expectedOffset) {
                console.error(`❌ Offset Alignment Error for ${page.id}: Expected ${expectedOffset}, Got ${textRecord.physical_page_offset}`);
                errorsRecord.push({ pageId: page.id, course: courseCode, type: 'alignment_error', expectedOffset, gotOffset: textRecord.physical_page_offset });
                isAligned = false;
            }

            if (isAligned) {
                console.log(`✅ Page ${page.id} is fully aligned.`);
            }
        }
    }
    
    await db.close();
}

async function verifyMigration() {
    console.log('Starting migration verification process...');

    const dbDir = process.env.SQLITE_DB_DIR || 'E:\\Books\\schoolpook\\OCR-Deployment\\input\\1th\\workflow\\output';
    if (!fs.existsSync(dbDir)) {
        console.error(`SQLite database directory not found at ${dbDir}`);
        return;
    }

    const offsets = await loadOffsets('./public/courses_offset_to_reprocess.csv');
    const errorsRecord: any[] = [];
    
    const files = fs.readdirSync(dbDir);
    for (const file of files) {
        if (file.endsWith('.db')) {
            const courseCode = file.replace('.db', '');
            const dbPath = path.join(dbDir, file);
            await verifyDatabase(dbPath, courseCode, offsets, errorsRecord);
        }
    }

    fs.writeFileSync('./verification_errors.json', JSON.stringify(errorsRecord, null, 2));
    console.log(`Verification complete. Found ${errorsRecord.length} errors. Results saved to verification_errors.json`);
}

if (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) {
    verifyMigration().catch(console.error);
}
