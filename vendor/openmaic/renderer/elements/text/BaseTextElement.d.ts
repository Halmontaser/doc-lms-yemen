import type { PPTTextElement } from '@openmaic/dsl';
export interface BaseTextElementProps {
    elementInfo: PPTTextElement;
    target?: string;
}
export declare function BaseTextElement({ elementInfo, target }: BaseTextElementProps): import("react/jsx-runtime").JSX.Element;
