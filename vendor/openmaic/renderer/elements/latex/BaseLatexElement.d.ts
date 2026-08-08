import type { PPTLatexElement } from '@openmaic/dsl';
import 'mathjax-full/js/input/tex/base/BaseConfiguration';
import 'mathjax-full/js/input/tex/ams/AmsConfiguration';
import 'mathjax-full/js/input/tex/noundefined/NoUndefinedConfiguration';
import 'mathjax-full/js/input/tex/boldsymbol/BoldsymbolConfiguration';
import 'mathjax-full/js/input/tex/html/HtmlConfiguration';
export interface BaseLatexElementProps {
    elementInfo: PPTLatexElement;
}
export declare function BaseLatexElement({ elementInfo }: BaseLatexElementProps): import("react/jsx-runtime").JSX.Element;
