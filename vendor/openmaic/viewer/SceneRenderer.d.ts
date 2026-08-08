import type { Scene } from '@openmaic/dsl';
import type { Action } from './action-types';
interface SceneRendererProps {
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
export declare function SceneRenderer({ scene, effects, whiteboardOpen, whiteboardElements, darkMode, mediaBaseUrl }: SceneRendererProps): import("react/jsx-runtime").JSX.Element;
export {};
