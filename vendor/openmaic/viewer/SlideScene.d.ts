import type { Scene } from '@openmaic/dsl';
import type { Action } from './action-types';
interface SlideSceneProps {
    scene: Scene<Action>;
    effects: {
        spotlight?: string;
        laser?: string;
    };
    whiteboardOpen: boolean;
    whiteboardElements: unknown[];
    darkMode: boolean;
    mediaBaseUrl?: string;
}
export declare function SlideScene({ scene, effects, whiteboardOpen, whiteboardElements, darkMode, mediaBaseUrl }: SlideSceneProps): import("react/jsx-runtime").JSX.Element | null;
export {};
