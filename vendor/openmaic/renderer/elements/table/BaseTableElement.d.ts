import type { PPTTableElement } from '@openmaic/dsl';
export interface BaseTableElementProps {
    elementInfo: PPTTableElement;
    target?: string;
}
export declare function BaseTableElement({ elementInfo, target }: BaseTableElementProps): import("react/jsx-runtime").JSX.Element;
