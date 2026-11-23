import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import * as fs from 'fs';
import * as path from 'path';
import csv from 'csv-parser';

// Supabase setup
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

// Load offset mappings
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

async function migrateDatabase(dbPath: string, courseCode: string, offsets: Record<string, number>) {
    console.log(`\n--- Migrating Database: ${dbPath} ---`);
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
        // Find pages for this lesson
        const pages = await db.all('SELECT * FROM pages WHERE lesson_id = ?', [lesson.id]);
        
        for (const page of pages) {
            const alignedPageNumber = (page.page_number || 0) + offsetCorrection;
            const content = page.ocr_text || '';
            
            // Find images for this page
            const images = await db.all('SELECT * FROM images WHERE page_id = ?', [page.id]);
            const imagePath = images.length > 0 ? images[0].local_path || images[0].r2_url : null;

            console.log(`Migrating page ${page.id} (Course: ${courseCode}) - Physical Page: ${alignedPageNumber}`);
            
            // Upsert text into lesson_texts
            const { error: txtError } = await supabase.from('lesson_texts').upsert({
                id: page.id,
                course_id: courseCode,
                physical_page_offset: alignedPageNumber,
                content: content
            });
            if (txtError) {
                console.error(`Error migrating text for ${page.id}:`, txtError.message);
            }
        }
    }
    await db.close();
}

async function migrateData() {
    console.log('Starting full migration from SQLite to Supabase...');
    
    const dbDir = process.env.SQLITE_DB_DIR || 'E:\\Books\\schoolpook\\OCR-Deployment\\input\\1th\\workflow\\output';
    if (!fs.existsSync(dbDir)) {
        console.error(`SQLite database directory not found at ${dbDir}`);
        return;
    }

    const offsets = await loadOffsets('./public/courses_offset_to_reprocess.csv');
    const targetCourse = process.argv[2];
    
    const files = fs.readdirSync(dbDir);
    for (const file of files) {
        if (file.endsWith('.db')) {
            const courseCode = file.replace('.db', '');
            if (targetCourse && courseCode !== targetCourse) {
                continue;
            }
            const dbPath = path.join(dbDir, file);
            await migrateDatabase(dbPath, courseCode, offsets);
        }
    }
    
    console.log('Full Migration complete.');
}

if (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) {
    migrateData().catch(console.error);
}
