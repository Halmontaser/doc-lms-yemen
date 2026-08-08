/** Design-token system for the OpenMAIC viewer.
 *  All visual constants live here so components never hardcode colours. */
export interface Theme {
    colors: {
        bg: string;
        bgAlt: string;
        surface: string;
        surfaceHover: string;
        surfaceActive: string;
        text: string;
        textSecondary: string;
        textMuted: string;
        primary: string;
        primaryHover: string;
        primaryGlow: string;
        accent: string;
        accentHover: string;
        border: string;
        borderSubtle: string;
        success: string;
        successBg: string;
        error: string;
        errorBg: string;
        warning: string;
        overlay: string;
        glassBg: string;
        glassBorder: string;
    };
    spacing: {
        xs: number;
        sm: number;
        md: number;
        lg: number;
        xl: number;
        xxl: number;
    };
    radii: {
        sm: number;
        md: number;
        lg: number;
        xl: number;
        pill: number;
        circle: string;
    };
    shadows: {
        sm: string;
        md: string;
        lg: string;
        glow: string;
        inset: string;
    };
    transitions: {
        fast: string;
        normal: string;
        slow: string;
        spring: string;
    };
    fonts: {
        sans: string;
        mono: string;
    };
}
export declare function getTheme(darkMode: boolean): Theme;
