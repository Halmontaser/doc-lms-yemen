import type { ClassroomViewerProps } from './types';
export type { ClassroomData, ClassroomViewerProps } from './types';
export { loadFromZip } from './zip-loader';
export declare function ClassroomViewer({ data: inputData, zipUrl, zipBlob, classroomUrl, mediaBaseUrl, dialog, onClose, darkMode, startScene, className, onProgress, onComplete, embed }: ClassroomViewerProps): import("react/jsx-runtime").JSX.Element | null;
