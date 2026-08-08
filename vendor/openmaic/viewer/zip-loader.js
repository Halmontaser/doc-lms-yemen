/**
 * ZIP loader — extract classroom.json + media from a ZIP file.
 * Requires `jszip` as an optional peer dependency.
 *
 * Usage:
 *   import { loadClassroomFromZip } from '@openmaic/viewer/zip';
 *   const data = await loadClassroomFromZip(zipBlob, { mediaBaseUrl: '/media/' });
 */
async function loadFromZip(zipBlob, options) {
    // Dynamic import — JSZip is an optional dependency
    const JSZip = (await import('./_virtual/index.js').then(function (n) { return n.i; })).default;
    const zip = await JSZip.loadAsync(zipBlob);
    // Find classroom JSON
    const jsonFile = zip.file(/classroom\.json$/i)[0];
    if (!jsonFile)
        throw new Error('No classroom.json found in ZIP');
    const text = await jsonFile.async('string');
    const data = JSON.parse(text);
    const base = options?.mediaBaseUrl ? options.mediaBaseUrl.replace(/\/$/, '') : '';
    // Rewrite image/video/audio paths
    data.scenes?.forEach(scene => {
        if (scene.type === 'slide' && scene.content?.canvas?.elements) {
            scene.content.canvas.elements.forEach((el) => {
                if (el.type === 'image' && el.src && !el.src.startsWith('http') && !el.src.startsWith('data:')) {
                    el.src = `${base}/${el.src}`;
                }
                if (el.type === 'video' && el.src && !el.src.startsWith('http')) {
                    el.src = `${base}/${el.src}`;
                }
            });
        }
        scene.actions?.forEach((a) => {
            if (a.type === 'speech' && a.audioUrl && !a.audioUrl.startsWith('http')) {
                a.audioUrl = `${base}/${a.audioUrl}`;
            }
        });
    });
    return data;
}
/**
 * Extract media files from a ZIP and return them as Object URLs.
 * Useful when you want to serve media directly from the ZIP without a server.
 */
async function extractMediaFromZip(zipBlob) {
    const JSZip = (await import('./_virtual/index.js').then(function (n) { return n.i; })).default;
    const zip = await JSZip.loadAsync(zipBlob);
    const urls = new Map();
    const mediaFiles = zip.file(/\.(png|jpg|jpeg|gif|webp|svg|mp3|wav|ogg|mp4|webm)$/i);
    for (const file of mediaFiles) {
        const blob = await file.async('blob');
        urls.set(file.name, URL.createObjectURL(blob));
    }
    return urls;
}

export { extractMediaFromZip, loadFromZip };
