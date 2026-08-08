interface PlaybackBarProps {
    current: number;
    total: number;
    actionCurrent: number;
    actionTotal: number;
    playing: boolean;
    speaker?: string | null;
    onPlay: () => void;
    onPause: () => void;
    onPrev: () => void;
    onNext: () => void;
    onToggleSidebar: () => void;
    darkMode: boolean;
    embed?: boolean;
}
export declare function PlaybackBar({ current, total, actionCurrent, actionTotal, playing, speaker, onPlay, onPause, onPrev, onNext, onToggleSidebar, darkMode, embed }: PlaybackBarProps): import("react/jsx-runtime").JSX.Element;
export {};
