import type { Scene } from '@openmaic/dsl';
import type { Action } from './action-types';
interface NavSidebarProps {
    scenes: Scene<Action>[];
    currentIdx: number;
    currentActionIdx: number;
    onSelect: (index: number) => void;
    onClose: () => void;
    darkMode: boolean;
    /** Optional lesson title for the sidebar header */
    title?: string;
}
export declare function NavSidebar({ scenes, currentIdx, currentActionIdx, onSelect, onClose, darkMode, title }: NavSidebarProps): import("react/jsx-runtime").JSX.Element;
export {};
