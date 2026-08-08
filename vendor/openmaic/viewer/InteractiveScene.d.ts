import type { Scene } from '@openmaic/dsl';
import type { Action } from './action-types';
interface InteractiveSceneProps {
    scene: Scene<Action>;
    darkMode: boolean;
}
export declare function InteractiveScene({ scene, darkMode }: InteractiveSceneProps): import("react/jsx-runtime").JSX.Element;
export {};
