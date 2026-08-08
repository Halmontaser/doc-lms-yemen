/**
 * ZIP loader — extract classroom.json + media from a ZIP file.
 * Requires `jszip` as an optional peer dependency.
 *
 * Usage:
 *   import { loadClassroomFromZip } from '@openmaic/viewer/zip';
 *   const data = await loadClassroomFromZip(zipBlob, { mediaBaseUrl: '/media/' });
 */
import type { ClassroomData } from './types';
interface ZipLoadOptions {
    /** Base URL for resolving media paths extracted from the ZIP */
    mediaBaseUrl?: string;
}
export declare function loadFromZip(zipBlob: Blob, options?: ZipLoadOptions): Promise<ClassroomData>;
/**
 * Extract media files from a ZIP and return them as Object URLs.
 * Useful when you want to serve media directly from the ZIP without a server.
 */
export declare function extractMediaFromZip(zipBlob: Blob): Promise<Map<string, string>>;
export {};
