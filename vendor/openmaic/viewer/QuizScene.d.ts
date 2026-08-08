import type { Scene } from '@openmaic/dsl';
import type { Action } from './action-types';
interface QuizSceneProps {
    scene: Scene<Action>;
    darkMode: boolean;
}
export declare function QuizScene({ scene, darkMode }: QuizSceneProps): import("react/jsx-runtime").JSX.Element;
export {};
