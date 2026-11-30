#!/usr/bin/env python3
"""
LMS Yemen Master Tutorial & Viral Reels Renderer
================================================
Renders all 9 Master 16:9 Episodes (EP00-EP08), 18 Extracted 9:16 Viral Reels,
and EP09_PLAY_TESTERS_OPTIN_9x16 (28 MP4 files total) using Pillow (libraqm RTL)
and FFmpeg synchronized to measured audio track durations.

Exclusive branding: lms-yem.com / lms-yemen.com (com.lmsyemen.expo)
Usage:
  python tutorial/05_AUTOMATION_TOOLKIT/render_tutorial_videos.py --all
  python tutorial/05_AUTOMATION_TOOLKIT/render_tutorial_videos.py --episode EP09
  python tutorial/05_AUTOMATION_TOOLKIT/render_tutorial_videos.py --verify-outputs
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
AUDIO_DIR = SCRIPT_DIR / "audio_tracks"
HANDBOOK_IMG_DIR = REPO_ROOT / "marketing" / "handbook" / "images"
PLAY_IMG_DIR = REPO_ROOT / "google-play-assets"
OUT_ROOT = SCRIPT_DIR / "rendered_videos"
MASTERS_DIR = OUT_ROOT / "masters"
REELS_DIR = OUT_ROOT / "reels"

FONT_BOLD_CANDIDATES = [
    "C:/Windows/Fonts/tahomabd.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
FONT_REGULAR_CANDIDATES = [
    "C:/Windows/Fonts/tahoma.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]


@dataclass(frozen=True)
class BeatSpec:
    image_rel: str
    headline: str
    caption: str
    step_label: str


@dataclass(frozen=True)
class VideoJob:
    video_id: str
    aspect: str  # "16:9" or "9:16"
    output_subdir: str  # "masters" or "reels"
    badge: str
    title: str
    accent_hex: str
    cta_text: str
    audio_tracks: Tuple[str, ...]
    beats: Tuple[BeatSpec, ...]


def find_binary(name: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    winget_candidate = Path.home() / "AppData" / "Local" / "Microsoft" / "WinGet" / "Links" / f"{name}.exe"
    if winget_candidate.exists():
        return str(winget_candidate)
    raise FileNotFoundError(f"Required binary '{name}' not found on PATH or WinGet Links.")


FFMPEG_BIN = find_binary("ffmpeg")
FFPROBE_BIN = find_binary("ffprobe")


def load_font(candidates: Sequence[str], size: int) -> ImageFont.FreeTypeFont:
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    raise FileNotFoundError(f"No font found among {candidates}")


def ensure_raqm_support() -> None:
    if not features.check("raqm"):
        raise RuntimeError(
            "Pillow libraqm support is required for crisp Arabic RTL shaping (features.check('raqm') == False)."
        )


def resolve_asset_image(rel_path: str) -> Path:
    if rel_path.startswith("play/"):
        p = PLAY_IMG_DIR / rel_path[len("play/") :]
    else:
        p = HANDBOOK_IMG_DIR / rel_path
    if not p.exists():
        raise FileNotFoundError(f"Missing screenshot asset: {p}")
    return p


def resolve_audio_path(track_id: str) -> Path:
    p = AUDIO_DIR / f"{track_id}.mp3"
    if not p.exists() or p.stat().st_size == 0:
        raise FileNotFoundError(f"Missing audio track: {p}")
    return p


def measure_duration_sec(media_path: Path) -> float:
    out = subprocess.check_output(
        [
            FFPROBE_BIN,
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(media_path),
        ],
        text=True,
    ).strip()
    return max(0.5, float(out))


def hex_to_rgb(hex_color: str) -> Tuple[int, int, int]:
    h = hex_color.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def wrap_rtl_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont,
    max_width: int,
) -> List[str]:
    words = text.split()
    lines: List[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip() if current else word
        bbox = draw.textbbox((0, 0), candidate, font=font, direction="rtl", language="ar")
        if (bbox[2] - bbox[0]) <= max_width or not current:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def draw_rtl_centered(
    draw: ImageDraw.ImageDraw,
    text: str,
    center_x: int,
    top_y: int,
    font: ImageFont.FreeTypeFont,
    fill: Tuple[int, int, int, int],
    max_width: int,
    line_gap: int = 8,
) -> int:
    lines = wrap_rtl_text(draw, text, font, max_width)
    y = top_y
    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=font, direction="rtl", language="ar")
        line_w = bbox[2] - bbox[0]
        line_h = bbox[3] - bbox[1]
        draw.text(
            (center_x - line_w // 2, y),
            line,
            font=font,
            fill=fill,
            direction="rtl",
            language="ar",
        )
        y += line_h + line_gap
    return y


def make_gradient_background(width: int, height: int, accent: Tuple[int, int, int]) -> Image.Image:
    base = Image.new("RGB", (width, height), (6, 17, 36))
    grad = Image.new("RGB", (1, height))
    top_c = (8, 22, 46)
    bot_c = (4, 11, 24)
    for y in range(height):
        t = y / max(1, height - 1)
        r = int(top_c[0] * (1 - t) + bot_c[0] * t)
        g = int(top_c[1] * (1 - t) + bot_c[1] * t)
        b = int(top_c[2] * (1 - t) + bot_c[2] * t)
        grad.putpixel((0, y), (r, g, b))
    base = grad.resize((width, height), Image.Resampling.BILINEAR)

    glow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    r, g, b = accent
    gdraw.ellipse((-width // 4, -height // 6, width // 2, height // 2), fill=(r, g, b, 34))
    gdraw.ellipse((width // 2, height // 2, int(width * 1.15), int(height * 1.15)), fill=(16, 185, 129, 24))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=90))

    combined = Image.alpha_composite(base.convert("RGBA"), glow)
    return combined


def build_frame_overlay(
    width: int,
    height: int,
    job: VideoJob,
    beat: BeatSpec,
    beat_idx: int,
    total_beats: int,
    viewport_rect: Tuple[int, int, int, int],
) -> Image.Image:
    """
    Create crisp transparent-center RGBA frame UI overlay with header badge,
    step progress bar, lower-third RTL subtitle box, and CTA strip.
    """
    accent = hex_to_rgb(job.accent_hex)
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    is_vertical = height > width
    font_badge = load_font(FONT_BOLD_CANDIDATES, 26 if is_vertical else 22)
    font_title = load_font(FONT_BOLD_CANDIDATES, 42 if is_vertical else 34)
    font_headline = load_font(FONT_BOLD_CANDIDATES, 34 if is_vertical else 28)
    font_caption = load_font(FONT_REGULAR_CANDIDATES, 28 if is_vertical else 24)
    font_cta = load_font(FONT_BOLD_CANDIDATES, 25 if is_vertical else 22)

    pad_x = 54 if is_vertical else 72
    top_safe = 110 if is_vertical else 34

    # Top domain pill (left) + Episode badge (right)
    brand_text = "lms-yem.com"
    bb = draw.textbbox((0, 0), brand_text, font=font_cta)
    bw, bh = bb[2] - bb[0], bb[3] - bb[1]
    draw.rounded_rectangle(
        (pad_x, top_safe, pad_x + bw + 32, top_safe + bh + 18),
        radius=18,
        fill=(15, 23, 42, 225),
        outline=(56, 189, 248, 170),
        width=2,
    )
    draw.text((pad_x + 16, top_safe + 8), brand_text, font=font_cta, fill=(125, 211, 252, 255))

    badge_bbox = draw.textbbox((0, 0), job.badge, font=font_badge, direction="rtl", language="ar")
    ebw = badge_bbox[2] - badge_bbox[0]
    ebh = badge_bbox[3] - badge_bbox[1]
    rx2 = width - pad_x
    rx1 = max(pad_x + bw + 48, rx2 - ebw - 36)
    draw.rounded_rectangle(
        (rx1, top_safe, rx2, top_safe + ebh + 20),
        radius=18,
        fill=(*accent, 235),
    )
    draw.text(
        (rx1 + (rx2 - rx1 - ebw) // 2, top_safe + 9),
        job.badge,
        font=font_badge,
        fill=(255, 255, 255, 255),
        direction="rtl",
        language="ar",
    )

    # Episode main title below top pills
    title_y = top_safe + max(bh, ebh) + (38 if is_vertical else 22)
    draw_rtl_centered(
        draw,
        job.title,
        width // 2,
        title_y,
        font_title,
        (248, 250, 252, 255),
        width - pad_x * 2,
        line_gap=6,
    )

    # Viewport frame border (screenshot renders underneath this transparent region)
    vx1, vy1, vx2, vy2 = viewport_rect
    draw.rounded_rectangle(
        (vx1 - 4, vy1 - 4, vx2 + 4, vy2 + 4),
        radius=26,
        outline=(*accent, 220),
        width=4,
    )

    # Step indicator pill sitting over top-right corner of viewport
    step_text = f"{beat.step_label}  ({beat_idx + 1}/{total_beats})"
    sb = draw.textbbox((0, 0), step_text, font=font_cta, direction="rtl", language="ar")
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    sx2 = vx2 - 18
    sx1 = sx2 - sw - 28
    sy1 = vy1 + 14
    draw.rounded_rectangle(
        (sx1, sy1, sx2, sy1 + sh + 14),
        radius=14,
        fill=(2, 6, 23, 220),
        outline=(*accent, 210),
        width=2,
    )
    draw.text(
        (sx1 + 14, sy1 + 6),
        step_text,
        font=font_cta,
        fill=(224, 242, 254, 255),
        direction="rtl",
        language="ar",
    )

    # Progress bar right beneath viewport
    bar_y = vy2 + 14
    bar_w = vx2 - vx1
    draw.rounded_rectangle((vx1, bar_y, vx2, bar_y + 8), radius=4, fill=(30, 41, 59, 220))
    fill_w = max(24, int(bar_w * ((beat_idx + 1) / total_beats)))
    draw.rounded_rectangle((vx2 - fill_w, bar_y, vx2, bar_y + 8), radius=4, fill=(*accent, 255))

    # Lower-third RTL Caption Card tightly fitted above safe CTA bar
    card_top = bar_y + (20 if is_vertical else 16)
    cta_height = 56 if is_vertical else 44
    bottom_safe = height - (160 if is_vertical else 24)
    card_bot = max(card_top + 140, bottom_safe - cta_height - 14)
    draw.rounded_rectangle(
        (pad_x, card_top, width - pad_x, card_bot),
        radius=22,
        fill=(10, 22, 42, 238),
        outline=(51, 65, 85, 220),
        width=2,
    )

    next_y = draw_rtl_centered(
        draw,
        beat.headline,
        width // 2,
        card_top + (22 if is_vertical else 14),
        font_headline,
        (125, 211, 252, 255),
        width - pad_x * 2 - 44,
        line_gap=6,
    )
    draw_rtl_centered(
        draw,
        beat.caption,
        width // 2,
        next_y + (12 if is_vertical else 6),
        font_caption,
        (241, 245, 249, 255),
        width - pad_x * 2 - 52,
        line_gap=8,
    )

    # Bottom CTA pill above safe bottom
    cta_y1 = card_bot + 14
    cta_y2 = cta_y1 + cta_height
    draw.rounded_rectangle(
        (pad_x + 36, cta_y1, width - pad_x - 36, cta_y2),
        radius=18,
        fill=(16, 185, 129, 235),
    )
    draw_rtl_centered(
        draw,
        job.cta_text,
        width // 2,
        cta_y1 + (13 if is_vertical else 8),
        font_cta,
        (255, 255, 255, 255),
        width - pad_x * 2 - 100,
        line_gap=2,
    )

    return overlay


def build_backdrop_base(
    width: int,
    height: int,
    job: VideoJob,
    beat: BeatSpec,
    beat_idx: int,
    total_beats: int,
    tmp_dir: Path,
) -> Tuple[Path, Path, Tuple[int, int, int, int]]:
    is_vertical = height > width
    accent = hex_to_rgb(job.accent_hex)

    if is_vertical:
        vp = (48, 344, width - 48, 1412)
    else:
        vp = (150, 160, width - 150, 816)

    bg_img = make_gradient_background(width, height, accent)
    overlay_img = build_frame_overlay(width, height, job, beat, beat_idx, total_beats, vp)

    # Bake static gradient behind non-viewport zones, keeping viewport clean for screenshot layer
    bg_path = tmp_dir / f"bg_{beat_idx}.png"
    bg_img.convert("RGB").save(bg_path, "PNG")

    overlay_path = tmp_dir / f"ov_{beat_idx}.png"
    overlay_img.save(overlay_path, "PNG")

    return bg_path, overlay_path, vp


def render_single_video(job: VideoJob) -> Path:
    width, height = (1920, 1080) if job.aspect == "16:9" else (1080, 1920)
    out_dir = MASTERS_DIR if job.output_subdir == "masters" else REELS_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{job.video_id}.mp4"

    audio_paths = [resolve_audio_path(tid) for tid in job.audio_tracks]
    for beat in job.beats:
        resolve_asset_image(beat.image_rel)

    with tempfile.TemporaryDirectory(prefix=f"lms_{job.video_id}_") as tmp_str:
        tmp_dir = Path(tmp_str)

        # Prepare merged audio if multi-track
        if len(audio_paths) == 1:
            merged_audio = tmp_dir / "audio.m4a"
            subprocess.run(
                [
                    FFMPEG_BIN,
                    "-y",
                    "-i",
                    str(audio_paths[0]),
                    "-c:a",
                    "aac",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    "-b:a",
                    "192k",
                    str(merged_audio),
                ],
                check=True,
                capture_output=True,
            )
            beat_durations: List[float] = []
        else:
            audio_concat = tmp_dir / "audio_concat.txt"
            audio_concat.write_text(
                "\n".join(f"file '{p.resolve().as_posix()}'" for p in audio_paths) + "\n",
                encoding="utf-8",
            )
            merged_audio = tmp_dir / "audio.m4a"
            subprocess.run(
                [
                    FFMPEG_BIN,
                    "-y",
                    "-f",
                    "concat",
                    "-safe",
                    "0",
                    "-i",
                    str(audio_concat),
                    "-c:a",
                    "aac",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    "-b:a",
                    "192k",
                    str(merged_audio),
                ],
                check=True,
                capture_output=True,
            )
            beat_durations = [measure_duration_sec(p) for p in audio_paths]

        total_audio_dur = measure_duration_sec(merged_audio)
        num_beats = len(job.beats)

        if len(beat_durations) == num_beats:
            scale_factor = total_audio_dur / max(0.1, sum(beat_durations))
            durations = [max(2.0, d * scale_factor) for d in beat_durations]
        else:
            per_beat = total_audio_dur / num_beats
            durations = [per_beat] * num_beats

        # Adjust last beat slightly so sum matches total_audio_dur accurately
        diff = total_audio_dur - sum(durations)
        durations[-1] = max(1.5, durations[-1] + diff)

        clip_paths: List[Path] = []
        fps = 30
        for idx, (beat, dur) in enumerate(zip(job.beats, durations)):
            bg_path, ov_path, vp = build_backdrop_base(width, height, job, beat, idx, num_beats, tmp_dir)
            shot_path = resolve_asset_image(beat.image_rel)
            clip_path = tmp_dir / f"clip_{idx}.mp4"
            clip_paths.append(clip_path)

            vp_w = vp[2] - vp[0]
            vp_h = vp[3] - vp[1]
            # Oversize source slightly and animate smooth sinusoidal ease-in-out crop pan across screenshot
            overscan_w = int(vp_w * 1.12)
            overscan_h = int(vp_h * 1.12)
            if idx % 2 == 0:
                direction_x = f"'(iw-ow)*0.5*(1-cos(PI*t/{dur:.3f}))'"
            else:
                direction_x = f"'(iw-ow)*0.5*(1+cos(PI*t/{dur:.3f}))'"
            direction_y = f"'(ih-oh)*0.25*(1-cos(PI*t/{dur:.3f}))'"

            filter_complex = (
                f"[0:v]scale={width}:{height},setsar=1[bg];"
                f"[1:v]scale={overscan_w}:{overscan_h}:force_original_aspect_ratio=increase,"
                f"crop={overscan_w}:{overscan_h}:(iw-ow)/2:(ih-oh)/2,"
                f"crop=w={vp_w}:h={vp_h}:x={direction_x}:y={direction_y},"
                f"setsar=1[pan];"
                f"[bg][pan]overlay=x={vp[0]}:y={vp[1]}:shortest=1[stage];"
                f"[2:v]scale={width}:{height},setsar=1[ov];"
                f"[stage][ov]overlay=0:0,format=yuv420p[vout]"
            )

            try:
                subprocess.run(
                    [
                        FFMPEG_BIN,
                        "-y",
                        "-loop",
                        "1",
                        "-t",
                        f"{dur:.3f}",
                        "-i",
                        str(bg_path),
                        "-loop",
                        "1",
                        "-t",
                        f"{dur:.3f}",
                        "-i",
                        str(shot_path),
                        "-loop",
                        "1",
                        "-t",
                        f"{dur:.3f}",
                        "-i",
                        str(ov_path),
                        "-filter_complex",
                        filter_complex,
                        "-map",
                        "[vout]",
                        "-r",
                        str(fps),
                        "-c:v",
                        "libx264",
                        "-preset",
                        "veryfast",
                        "-crf",
                        "22",
                        "-threads",
                        "4",
                        "-pix_fmt",
                        "yuv420p",
                        str(clip_path),
                    ],
                    check=True,
                    capture_output=True,
                    text=True,
                )
            except subprocess.CalledProcessError as err:
                raise RuntimeError(f"FFmpeg clip failed for {job.video_id} beat {idx}: {err.stderr[-1500:]}") from err

        video_concat_txt = tmp_dir / "video_concat.txt"
        video_concat_txt.write_text(
            "\n".join(f"file '{p.resolve().as_posix()}'" for p in clip_paths) + "\n",
            encoding="utf-8",
        )

        tmp_final = tmp_dir / f"{job.video_id}.final.mp4"
        subprocess.run(
            [
                FFMPEG_BIN,
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(video_concat_txt),
                "-i",
                str(merged_audio),
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-ar",
                "44100",
                "-ac",
                "2",
                "-b:a",
                "192k",
                "-movflags",
                "+faststart",
                "-shortest",
                str(tmp_final),
            ],
            check=True,
            capture_output=True,
        )
        shutil.move(str(tmp_final), str(out_path))

    return out_path


def get_video_catalog() -> List[VideoJob]:
    """Full catalog of 9 Master 16:9 Episodes + 18 Extracted 9:16 Viral Reels + EP09 Play Testers Reel."""
    return [
        # ==================== 9 MASTER 16:9 EPISODES ====================
        VideoJob(
            video_id="EP00_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP00 • الحل الهندسي الشامل",
            title="منصة المدرسة الرقمية اليمنية — نظام بيئي تعليمي كامل بدون نت",
            accent_hex="#0284c7",
            cta_text="ابدأ رحلتك الآن مجاناً على المنصة الرسمية: lms-yem.com",
            audio_tracks=("EP00_OVERVIEW_HIGH_SOLUTION_MASTER",),
            beats=(
                BeatSpec("01-home.png", "وداعاً لتعقيدات الروابط وتكاليف الدروس الخصوصية", "منصة واحدة تجمع المنهج اليمني الكامل بتصميم عربي أصيل وسرعة فائقة.", "الرؤية"),
                BeatSpec("02-courses-catalog.png", "المناهج اليمنية الرسمية من الصف الأول حتى الثالث الثانوي", "تصفح كافة الكتب والمواد مصنفة حسب الصف والشعبة الدراسية في ثوانٍ.", "الكتالوج"),
                BeatSpec("08-simulators.png", "مختبرات علمية وذكاء اصطناعي يعمل حتى في المناطق محدودة الاتصال", "تحميل الدروس ومشغلات المحاكاة مسبقاً لتوفير باقة الإنترنت بنسبة 90%.", "التفوق التقني"),
                BeatSpec("19-teacher-print-area.png", "تمكين اقتصادي وأكاديمي كامل للمعلم اليمني", "اختبارات وزارية وأوراق A4 بختم الوزارة وحصص تفاعلية تدر دخلاً كريماً.", "تمكين المعلم"),
            ),
        ),
        VideoJob(
            video_id="EP01_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP01 • البداية السريعة والأوفلاين",
            title="التثبيت كـ تطبيق مستقل وحفظ الوحدات بدون إنترنت",
            accent_hex="#0d9488",
            cta_text="جرّب التصفح الأوفلاين اليوم مجاناً عبر: lms-yem.com/download",
            audio_tracks=("EP01_SC_01", "EP01_SC_02", "EP01_SC_03"),
            beats=(
                BeatSpec("clean_yemen_auth_desktop.png", "دخول سريع بالاسم وكلمة مرور مكونة من 4 أرقام فقط", "لا حاجة لبريد إلكتروني معقد أو خطوات تسجيل طويلة للطلاب في القرى والمدن.", "المشهد 1: البداية"),
                BeatSpec("03-my-courses.png", "تنزيل وحدة دراسية كاملة بضغطة زر واحدة", "اختر كتابك واحفظ الدروس، البطاقات، والاختبارات على هاتفك للأبد بدون إنترنت.", "المشهد 2: الحفظ"),
                BeatSpec("10-settings.png", "تثبيت فوري كتطبيق خفيف على أندرويد وآيفون", "أضف المنصة للشاشة الرئيسية أو ثبّت نسخة أندرويد واستقبل تحديثاتك تلقائياً.", "المشهد 3: التثبيت"),
            ),
        ),
        VideoJob(
            video_id="EP02_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP02 • دورة إتقان الدرس الثلاثية",
            title="من الحفظ التلقيني إلى الفهم الراسخ: تعلّم ← تدرّب ← طبّق",
            accent_hex="#7c3aed",
            cta_text="أنهِ درسك بإتقان 100% الآن على: lms-yem.com",
            audio_tracks=("EP02_SC_01", "EP02_SC_02", "EP02_SC_03"),
            beats=(
                BeatSpec("11-lesson-activities.png", "خريطة أنشطة ذكية لكل درس داخل المنهج", "تنظيم بصري واضح يقسم الدرس إلى مرحلة الشرح، التدريب الممتع، والاختبار.", "1. هيكل الدرس"),
                BeatSpec("20-act-html-lesson.png", "المرحلة الأولى: الدرس التفاعلي المشروح بالمعادلات والرسوم", "شرح مبسط ينطق المفاهيم الصعبة ويحول الصفحة الجامدة إلى تجربة بصرية حية.", "2. تعلّم"),
                BeatSpec("22-act-flashcards.png", "المرحلة الثانية والثالثة: بطاقات الاستذكار ثم أسئلة الأتمتة", "ثبّت المعلومات ببطاقات القلب السريعة وتأكد من جاهزيتك فوراً قبل الانتقال.", "3. تدرّب وطبّق"),
            ),
        ),
        VideoJob(
            video_id="EP03_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP03 • معمل العلوم الافتراضي PhET",
            title="مختبر الفيزياء والكيمياء والأحياء في جيبك بدون خطورة أو نت",
            accent_hex="#2563eb",
            cta_text="افتح مختبرك العلمي الآن من هاتفك عبر: lms-yem.com",
            audio_tracks=("EP03_SC_01", "EP03_SC_02", "EP03_SC_03"),
            beats=(
                BeatSpec("08-simulators.png", "أكثر من محاكي علمي مدمج باللغة العربية", "جرّب قوانين نيوتن، الدوائر الكهربائية، والذرات بأصابعك في أي وقت.", "المختبر"),
                BeatSpec("simulation-viewer-demo.png", "تحكم تفاعلي بالمتغيرات الفيزيائية والكيميائية", "شاهد تأثير الجهد والمقاومة والكتلة لحظياً لتفهم القوانين العلمية بعمق.", "التفاعل الحي"),
                BeatSpec("20-act-html-lesson.png", "ربط مباشر بين التجربة المعملية والأسئلة الوزارية", "تحويل المعادلات المجردة إلى تطبيقات واضحة تضمن الدرجة الكاملة بالامتحان.", "النتيجة"),
            ),
        ),
        VideoJob(
            video_id="EP04_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP04 • قهر الأتمتة الوزارية",
            title="بنك الأسئلة الوزارية المؤتمتة بوضعي التدريب والامتحان الحقيقي",
            accent_hex="#d97706",
            cta_text="تحدّ نفسك الآن باختبارات وزارية حقيقية على: lms-yem.com",
            audio_tracks=("EP04_SC_01", "EP04_SC_02", "EP04_SC_03"),
            beats=(
                BeatSpec("21-act-question-bank.png", "بنوك أسئلة شاملة لكل درس ووحدة ونموذج وزاري", "تدرّب على نفس صياغة ورقة التظليل الوزارية في التاسع والثالث الثانوي.", "بنك الأسئلة"),
                BeatSpec("04-progress.png", "وضع التدريب الفوري لتصحيح الأخطاء والتعليل", "اكتشف نقطة ضعفك مع شرح السبب الصحيح لكل فقرة واحصل على تحليل أدائك.", "التصحيح والتقدم"),
                BeatSpec("21-act-question-bank.png", "وضع الامتحان المؤقت لكسر رهبة القاعة الامتحانية", "مؤقت تنازلي وتصحيح نهائي دقيق يعودك على إدارة الوقت بثقة وهدوء.", "الامتحان الفعلي"),
            ),
        ),
        VideoJob(
            video_id="EP05_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP05 • أستاذك الذكي DeepTutor",
            title="الحوار السقراطي، المسار التكيفي، ونظام التلعيب والتحفيز XP",
            accent_hex="#9333ea",
            cta_text="جرّب معلمك الذكي واكسب نقاط التميز الآن: lms-yem.com",
            audio_tracks=("EP05_DEEPTUTOR_ADAPTIVE_MASTER",),
            beats=(
                BeatSpec("07-deeptutor.png", "معلم ذكي يفهم مستواك ويشرح لك خطوة بخطوة", "لا يعطيك الإجابة جاهزة فقط، بل يحاورك حتى تصل للفهم الصحيح بنفسك.", "DeepTutor"),
                BeatSpec("04-progress.png", "خطة دراسية تكيفية تعالج فجواتك تلقائياً", "تقارير واضحة تحدد المواد التي تحتاج تركيزاً إضافياً قبل الاختبارات.", "المسار التكيفي"),
                BeatSpec("05-social.png", "لوحة الشرف ونقاط XP والتشجيع التفاعلي", "نافس زملاء صفك واجمع الشارات والنقاط مع كل إنجاز حقيقي داخل المنصة.", "التلعيب"),
            ),
        ),
        VideoJob(
            video_id="EP06_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP06 • إمبراطورية المعلم اليمني",
            title="لوحة المعلم: امتحانات A4، إدارة الفصول، الترويج، والدخل الإضافي",
            accent_hex="#059669",
            cta_text="أنشئ حساب معلم وابدأ التمكين المهني الآن عبر: lms-yem.com",
            audio_tracks=("EP06_TEACHER_COMMAND_MASTER",),
            beats=(
                BeatSpec("12-teacher-dashboard.png", "مركز قيادة متكامل للمعلم في المدارس والمعاهد", "تابع طلابك، فصولك، وحجوزاتك المباشرة من لوحة واضحة وسريعة.", "مركز القيادة"),
                BeatSpec("moe_quiz_printable_a4.png", "توليد أوراق امتحانات رسمية A4 بترويسة الوزارة في 60 ثانية", "وفّر ساعات من التنسيق اليدوي واحصل على نسخة جاهزة للطباعة فوراً.", "الطباعة A4"),
                BeatSpec("14-teacher-classes.png", "إدارة فصولك وحصصك الخصوصية المباشرة بكل احترافية", "بناء ملفك التعريفي الموثق واستقبال طلبات الحجز من كافة المحافظات.", "الحصص والدخل"),
            ),
        ),
        VideoJob(
            video_id="EP07_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP07 • بوابة ولي الأمر واقتصاد النقاط",
            title="اطمئن على مستوى أبنائك برمز ربط عائلي وباقات نقاط مرنة",
            accent_hex="#0284c7",
            cta_text="اربط حساب ابنك وتابع إنجازه لحظياً على: lms-yem.com",
            audio_tracks=("EP07_PARENT_PORTAL_MASTER",),
            beats=(
                BeatSpec("04-progress.png", "متابعة دقيقة لنسبة الإنجاز وساعات المذاكرة الحقيقية", "تقارير صافية لأولياء الأمور دون اختراق خصوصية أو تعقيد.", "التقارير"),
                BeatSpec("09-subscriptions.png", "اقتصاد نقاط عادل وفترة سماح تشجيعية للجميع", "رصيد نقاط مجاني للمتفوقين مع باقات مرنة وموثوقة للجميع.", "اقتصاد النقاط"),
                BeatSpec("06-study-party.png", "بيئة تعلم آمنة ومجموعات مذاكرة منضبطة", "أدوات رقابة عائلية وحماية كاملة للمحتوى التعليمي والطلابي.", "الأمان الأسري"),
            ),
        ),
        VideoJob(
            video_id="EP08_MASTER_16x9",
            aspect="16:9",
            output_subdir="masters",
            badge="EP08 • مشغل الجلسات Classroom Player",
            title="بديل المعلم التفاعلي في الوضع الفاتح بالصوت والمحاكي والـ 3D",
            accent_hex="#0ea5e9",
            cta_text="افتح جلستك التفاعلية الأولى الآن عبر: lms-yem.com",
            audio_tracks=("EP08_CLASSROOM_PLAYER_MASTER",),
            beats=(
                BeatSpec("24-act-classroom.png", "تجربة قاعة دراسية حية بتصميم نهاري مريح للعين", "مشغل خفيف يندمج فيه الصوت، السبورة التفاعلية، والخطوات المرئية.", "قاعة Classroom"),
                BeatSpec("classroom-test.png", "أدوات تفاعلية مدمجة تشرح المفاهيم المعقدة بصرياً", "نماذج علمية ذكية تتحرك أثناء الشرح الصوتي وتتحقق من فهم الطالب.", "الشرح التفاعلي"),
                BeatSpec("23-act-videos.png", "مرونة كاملة على الهواتف الاقتصادية والشاشات الكبيرة", "أداء سريع واستهلاك ضئيل جداً لبيانات الإنترنت في كل قرية يمنية.", "توافق الأجهزة"),
            ),
        ),

        # ==================== 18 EXTRACTED 9:16 VIRAL REELS ====================
        VideoJob(
            video_id="EP00_VIRAL_STUDENT_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="ريلز الطالب • 36ث",
            title="مدرسة كاملة في جيبك حتى لو انقطع الإنترنت!",
            accent_hex="#0284c7",
            cta_text="حمّل وابدأ مجاناً الآن: lms-yem.com/download",
            audio_tracks=("EP00_OVERVIEW_VIRAL_STUDENT",),
            beats=(
                BeatSpec("play/screenshot-1-courses.png", "النت ضعيف أو مقطوع؟ المذاكرة لن تتوقف بعد اليوم", "تطبيق المدرسة الرقمية مصمم لظروف الشبكة والطاقة في اليمن.", "المشكلة والحل"),
                BeatSpec("play/screenshot-2-simulators.png", "شروحات + معمل علوم + بنك وزاري في تطبيق واحد خفيف", "تدرّب في الفيزياء والكيمياء والأتمتة الوزارية مباشرة من هاتفك.", "الأدوات"),
                BeatSpec("03-my-courses.png", "احفظ دروس وحدتك مرة واحدة وذاكر أوفلاين للأبد", "انضم الآن مع آلاف الطلاب الأوائل من كل المحافظات.", "ابدأ أوفلاين"),
            ),
        ),
        VideoJob(
            video_id="EP00_VIRAL_TEACHER_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="ريلز المعلم • 35ث",
            title="من المعلم التقليدي إلى المعلم الرقمي الرائد باليمن!",
            accent_hex="#059669",
            cta_text="أنشئ بوابة معلمك الآن: lms-yem.com",
            audio_tracks=("EP00_OVERVIEW_VIRAL_TEACHER",),
            beats=(
                BeatSpec("12-teacher-dashboard.png", "هل تستهلك ساعات لكتابة الاختبارات وتصحيحها؟", "لوحة المعلم تعطيك أدوات ذكية تختصر 80% من وقت التحضير.", "لوحة المعلم"),
                BeatSpec("moe_quiz_printable_a4.png", "اختبارات A4 وزارية جاهزة للطباعة بترويسة رسمية", "اختَر الدرس ومستوى الصعوبة واضغط تصدير PDF في ثوانٍ.", "امتحان في دقيقة"),
                BeatSpec("14-teacher-classes.png", "ابنِ سمعتك المهنية وقدّم حصصك لطلاب اليمن كله", "أدِر طلابك ومواعيدك ودخلك من مكان واحد منظم.", "التمكين المهني"),
            ),
        ),
        VideoJob(
            video_id="EP01_VIRAL_01_OFFLINE_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="أوفلاين حقيقي • EP01",
            title="ادخل في 5 ثوانٍ واحفظ كتبك بدون إنترنت!",
            accent_hex="#0d9488",
            cta_text="جرّب الدخول السريع الآن: lms-yem.com",
            audio_tracks=("EP01_SC_01",),
            beats=(
                BeatSpec("play/screenshot-3-auth.png", "بدون تعقيد إيميل — دخول برقم PIN من 4 خانات", "سجّل حسابك في لحظة واحفظ كتب صفك الدراسي مباشرة.", "دخول فوري"),
                BeatSpec("03-my-courses.png", "تخزين محلي ذكي يعمل بدون شبكة نهائياً", "صفحات المنهج، الأنشطة، والاختبارات جاهزة طوال الأسبوع.", "بدون نت"),
            ),
        ),
        VideoJob(
            video_id="EP01_VIRAL_02_PWA_INSTALL_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="تثبيت خفيف • EP01",
            title="ثبّت تطبيق المنصة بحجم أقل من صورة عالية الدقة!",
            accent_hex="#0ea5e9",
            cta_text="صفحة التحميل الرسمية: lms-yem.com/download",
            audio_tracks=("EP01_SC_03",),
            beats=(
                BeatSpec("01-home.png", "تطبيق ذكي فائق الخفة لا يستهلك ذاكرة هاتفك", "تحديثات تلقائية سريعة ومساحة حفظ انتقائية للوحدات.", "تثبيت نظيف"),
                BeatSpec("10-settings.png", "تحكم كامل بمساحة التخزين وحذف الوحدات المنتهية", "صُمم ليعمل بسلاسة حتى على الهواتف الاقتصادية.", "تحكم بالمساحة"),
            ),
        ),
        VideoJob(
            video_id="EP02_VIRAL_01_MASTERY_LOOP_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="سر الفهم • EP02",
            title="لا تحفظ الدرس ببغائياً! طبّق قاعدة 3 خطوات للإتقان",
            accent_hex="#7c3aed",
            cta_text="افتح أنشطة درسك الآن: lms-yem.com",
            audio_tracks=("EP02_SC_01",),
            beats=(
                BeatSpec("11-lesson-activities.png", "1. تعلّم  •  2. تدرّب  •  3. طبّق", "تسلسل علمي مدروس يحوّل المعلومة من قصيرة المدى إلى راسخة.", "خطة الدرس"),
                BeatSpec("20-act-html-lesson.png", "دروس تفاعلية ناطقة ومصورة بدل القراءة المملة", "افهم القواعد والمعادلات بأسلوب بصري مبسط.", "الفهم الحقيقي"),
            ),
        ),
        VideoJob(
            video_id="EP02_VIRAL_02_FLASHCARDS_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="بطاقات ذكية • EP02",
            title="راجع وحدة كاملة في 10 دقائق قبل الحصة!",
            accent_hex="#8b5cf6",
            cta_text="اختبر ذاكرتك الآن على: lms-yem.com",
            audio_tracks=("EP02_SC_03",),
            beats=(
                BeatSpec("22-act-flashcards.png", "بطاقات الاستذكار النشط Interactive Flashcards", "اقلب البطاقة واختبر استدعاء التعريفات والقوانين فوراً.", "مراجعة سريعة"),
                BeatSpec("21-act-question-bank.png", "تحقق من جاهزيتك بأسئلة سريعة عقب البطاقات", "اعرف فوراً إن كنت أتقنت الدرس بنسبة 100%.", "جاهزية تامة"),
            ),
        ),
        VideoJob(
            video_id="EP03_VIRAL_01_PHET_LAB_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="مختبر PhET • EP03",
            title="معمل فيزياء وكيمياء كامل في جيبك مجاناً!",
            accent_hex="#2563eb",
            cta_text="أجرِ تجربتك الآن على: lms-yem.com",
            audio_tracks=("EP03_SC_01",),
            beats=(
                BeatSpec("08-simulators.png", "لا تحتاج معملاً حقيقياً أو أدوات خطرة", "جرّب المحاكيات العلمية التفاعلية مباشرة من الجوال.", "المعمل الرقمي"),
                BeatSpec("simulation-viewer-demo.png", "اسحب المؤشرات وشاهد القانون العلمي يتحرك أمامك", "ربط التجربة بالرسوم البيانية لتثبيت الفهم العلمي.", "تفاعل مباشر"),
            ),
        ),
        VideoJob(
            video_id="EP03_VIRAL_02_NO_NET_SCIENCE_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="علوم بدون نت • EP03",
            title="كيف تفهم قوانين الفيزياء الصعبة بدون حفظ أعمى؟",
            accent_hex="#1d4ed8",
            cta_text="افتح محاكي العلوم في المنصة: lms-yem.com",
            audio_tracks=("EP03_SC_03",),
            beats=(
                BeatSpec("simulation-viewer-demo.png", "غيّر القوة والكتلة وشاهد النتيجة اللحظية", "التجربة العملية أرسخ بـ 5 أضعاف من الحفظ النظري.", "التطبيق"),
                BeatSpec("20-act-html-lesson.png", "ملخصات وتطبيقات مصورة جاهزة لأسئلة الامتحان", "حول التجربة إلى درجات حقيقية في الاختبار الوزاري.", "التفوق"),
            ),
        ),
        VideoJob(
            video_id="EP04_VIRAL_01_MOE_QUIZ_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="أتمتة وزارية • EP04",
            title="تدريب ذكي على بنك الأسئلة الوزارية المؤتمتة!",
            accent_hex="#d97706",
            cta_text="ابدأ تحدي الأسئلة الآن: lms-yem.com",
            audio_tracks=("EP04_SC_01",),
            beats=(
                BeatSpec("21-act-question-bank.png", "تعلّم نمط الأتمتة الوزارية بالصيغة المعتمدة", "تصحيح فوري وتوضيح سبب الإجابة الصحيحة لكل سؤال.", "وضع التدريب"),
                BeatSpec("04-progress.png", "لوحة تحليلك تعرض مستواك الحقيقي في كل مادة", "ركز مجهودك على الوحدات الأقل درجة بسرعة.", "تحليل الأداء"),
            ),
        ),
        VideoJob(
            video_id="EP04_VIRAL_02_EXAM_MODE_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="امتحان تجريبي • EP04",
            title="اكسر رهبة اللجنة الوزارية قبل يوم الامتحان بأسابيع!",
            accent_hex="#f59e0b",
            cta_text="جرّب وضع الامتحان المؤقت: lms-yem.com",
            audio_tracks=("EP04_SC_03",),
            beats=(
                BeatSpec("21-act-question-bank.png", "مؤقت امتحان فعلي يحاكي قاعة الامتحان الوزاري", "تعلّم توزيع الوقت وضبط التظليل تحت الضغط الهادئ.", "محاكاة القاعة"),
                BeatSpec("04-progress.png", "نتيجة فورية مع قائمة الأخطاء للمراجعة الدقيقة", "ادخل لجنتك وأنت واثق بإجابتك ومعتاد على النمط.", "ثقة 100%"),
            ),
        ),
        VideoJob(
            video_id="EP05_VIRAL_01_DEEPTUTOR_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="DeepTutor الذكي • EP05",
            title="معلم ذكي يفهم منهجك اليمني ويجيبك فوراً 24/7!",
            accent_hex="#9333ea",
            cta_text="اسأل معلمك الذكي الآن: lms-yem.com",
            audio_tracks=("EP05_VIRAL_01",),
            beats=(
                BeatSpec("07-deeptutor.png", "لماذا تسأل عشوائياً إذا كان لديك أستاذ متخصص بالمنهج؟", "حوار سقراطي يدرّبك على التفكير ويكتشف خطأك فوراً.", "حوار سقراطي"),
                BeatSpec("11-lesson-activities.png", "مرتبط مباشرة بفقرات كتابك المدرسي الرسمي", "توجيه فوري للدرس والتدريب المناسب لمستواك.", "تخصيص ذكي"),
            ),
        ),
        VideoJob(
            video_id="EP05_VIRAL_02_GAMIFICATION_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="متعة وتحدي • EP05",
            title="المذاكرة صارت لعبة ممتعة تجمع فيها نقاط XP وتحديات!",
            accent_hex="#a855f7",
            cta_text="تصدّر لوحة الشرف اليوم عبر: lms-yem.com",
            audio_tracks=("EP05_DEEPTUTOR_VIRAL",),
            beats=(
                BeatSpec("05-social.png", "تنافس شريف مع زملائك وأوسمة تفوق لكل وحدة", "حوّل روتين الدراسة إلى إنجاز يومي محفّز.", "المجتمع التنافسي"),
                BeatSpec("06-study-party.png", "غرف مذاكرة جماعية وتحديات بين المدارس والمحافظات", "تعلّم مع أصدقائك واحصل على جوائز النقاط.", "تحديات جماعية"),
            ),
        ),
        VideoJob(
            video_id="EP06_VIRAL_01_EXAM_60S_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="امتحان في 60ث • EP06",
            title="حضّر ورقة امتحان وزارة رسمية A4 في 60 ثانية فقط!",
            accent_hex="#059669",
            cta_text="ولّد اختبارك الأول الآن مجاناً: lms-yem.com",
            audio_tracks=("EP06_TEACHER_EXAM_VIRAL",),
            beats=(
                BeatSpec("15-teacher-exams.png", "وداعاً للسهر على برامج التنسيق المعقدة!", "اختر الدروس وعدد الأسئلة وخيارات التوزيع الآلي.", "اختيار الدروس"),
                BeatSpec("moe_quiz_printable_a4.png", "ترويسة الوزارة + كليشة التوقيع جاهزة للطباعة A4", "PDF نقي بدون قص أو تداخل أرقام نهائياً.", "طباعة رسمية"),
            ),
        ),
        VideoJob(
            video_id="EP06_VIRAL_02_MONETIZE_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="دخل للمعلم • EP06",
            title="كيف تحوّل خبرتك التدريسية إلى دخل إضافي مستقر؟",
            accent_hex="#10b981",
            cta_text="فعّل ملفك التعليمي وحصصك الآن: lms-yem.com",
            audio_tracks=("EP06_TEACHER_MONETIZE_VIRAL",),
            beats=(
                BeatSpec("13-teacher-courses.png", "انشر ملخصاتك وبنوك أسئلتك تحت اسمك وتخصصك", "وصول مباشر للطلاب في صنعاء وعدن وتعز وحضرموت وكل اليمن.", "بناء الانتشار"),
                BeatSpec("17-teacher-students.png", "جدول حصص منظّم ومتابعة دقيقة لكل طالب مشترك", "أدِر مجموعات التقوية وحجوزاتك بثقة واحترافية.", "إدارة الطلاب"),
            ),
        ),
        VideoJob(
            video_id="EP06_VIRAL_03_TEACHER_PROFILE_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="بروفايل المعلم • EP06",
            title="أقوى بوابة ترويج شخصية للمعلم المتميز في اليمن",
            accent_hex="#14b8a6",
            cta_text="شارك رابط ملفك مع طلابك الآن: lms-yem.com",
            audio_tracks=("EP06_TEACHER_PROFILE_DEMO",),
            beats=(
                BeatSpec("16-teacher-planner.png", "خطة دروس أسبوعية وموارد جاهزة ومرتبة", "ارفع ملفاتك وعروضك مرة واحدة وشاركها بذكاء.", "التخطيط والموارد"),
                BeatSpec("18-teacher-resources.png", "بوابة تواصل منظمة وتقييمات حقيقية من الطلاب وأولياء الأمور", "اصنع هويتك التعليمية الموثوقة الرقمية.", "الثقة والتقييم"),
            ),
        ),
        VideoJob(
            video_id="EP07_VIRAL_01_PARENT_CODE_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="بوابة ولي الأمر • EP07",
            title="اطمئن على مستوى ابنك الدراسي من هاتفك في دقيقة!",
            accent_hex="#0284c7",
            cta_text="اربط حساب ولي الأمر الآن مجاناً: lms-yem.com",
            audio_tracks=("EP07_PARENT_VIRAL",),
            beats=(
                BeatSpec("04-progress.png", "كود ربط عائلي مباشر لمتابعة التقدم والاختبارات", "شاهد المواد المنجزة ودرجات الاختبارات الوزارية بدقة.", "رقابة مطمئنة"),
                BeatSpec("09-subscriptions.png", "متابعة النقاط والمكافآت في بيئة آمنة ومحمية", "استثمر في تعليم أبنائك بأعلى جودة وأقل تكلفة.", "استثمار آمن"),
            ),
        ),
        VideoJob(
            video_id="EP08_VIRAL_01_CLASSROOM_PLAYER_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="بديل المعلم • EP08",
            title="حصة تفاعلية بالصوت والـ 3D تشرح لك الدرس وكأنك في الصف!",
            accent_hex="#0ea5e9",
            cta_text="افتح حصة Classroom الآن: lms-yem.com",
            audio_tracks=("EP08_CLASSROOM_PLAYER_VIRAL",),
            beats=(
                BeatSpec("24-act-classroom.png", "مشغل Classroom التفاعلي في الوضع الفاتح الواضح", "صوت نقي + نص منسق + أمثلة تطبيقية بالترتيب.", "تجربة الفصل"),
                BeatSpec("classroom-test.png", "اختبار فهم سريع في نهاية كل فكرة رئيسية", "لا تنتقل للنقطة التالية إلا وأنت متأكد من استيعابك.", "استيعاب مضمون"),
            ),
        ),
        VideoJob(
            video_id="EP08_VIRAL_02_CLASSROOM_COMPARE_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="خفيف وسريع • EP08",
            title="فرق كبير: تطبيق تعليمي خفيف مقابل الدورات الثقيلة المكلفة!",
            accent_hex="#06b6d4",
            cta_text="جرّب الحصص الخفيفة اليوم عبر: lms-yem.com",
            audio_tracks=("EP08_CLASSROOM_COMPARE_VIRAL",),
            beats=(
                BeatSpec("23-act-videos.png", "لا يستهلك الباقة ولا يتقطع على شبكة 3G", "تعلّم بالصوت والشرائح الذكية دون تحميل جيجابايت فيديو.", "توفير 90% نت"),
                BeatSpec("24-act-classroom.png", "متوافق مع الهواتف الاقتصادية والتابلت وشاشات الفصول", "تعليم عالي الجودة يصل إلى أبعد قرية يمنية.", "للجميع"),
            ),
        ),

        # ==================== EP09: GOOGLE PLAY TESTERS OPT-IN REEL ====================
        VideoJob(
            video_id="EP09_PLAY_TESTERS_OPTIN_9x16",
            aspect="9:16",
            output_subdir="reels",
            badge="اختبار Google Play • EP09",
            title="كن من أوائل مطلقي تطبيق المدرسة الرقمية على Google Play!",
            accent_hex="#10b981",
            cta_text="سجّل الآن في 30 ثانية: lms-yem.com/download",
            audio_tracks=("EP09_PLAY_TESTERS_OPTIN",),
            beats=(
                BeatSpec("play/google-play-feature-graphic-1024x500.png", "تطبيق الأندرويد الرسمي على Google Play في مرحلته الأخيرة", "نحتاج 20 مختبراً يمنياً لإكمال فترة الـ 14 يوماً قبل الإطلاق العام.", "المهمة"),
                BeatSpec("play/screenshot-1-courses.png", "الخطوة 1: سجّل Gmail  •  الخطوة 2: قبول ثم تثبيت من المتجر", "رابط مباشر في lms-yem.com/download يجهز لك الاشتراك في ثوانٍ.", "كيف تشترك؟"),
                BeatSpec("play/screenshot-2-simulators.png", "جرّب المعمل والمنهج بدون نت وأرسل رأيك من داخل التطبيق", "ملاحظاتك ترفع جودة التطبيق وتفتح التحميل الرسمي لكل طلاب اليمن!", "شارك وأطلق"),
            ),
        ),
    ]


def verify_rendered_outputs(jobs: Sequence[VideoJob]) -> bool:
    expected_count = len(jobs)
    ok_count = 0
    errors: List[str] = []

    for job in jobs:
        out_dir = MASTERS_DIR if job.output_subdir == "masters" else REELS_DIR
        mp4 = out_dir / f"{job.video_id}.mp4"
        if not mp4.exists():
            errors.append(f"MISSING: {mp4}")
            continue

        size_bytes = mp4.stat().st_size
        if size_bytes < 50_000:
            errors.append(f"TOO SMALL ({size_bytes}B): {mp4.name}")
            continue

        probe_raw = subprocess.check_output(
            [
                FFPROBE_BIN,
                "-v",
                "error",
                "-show_entries",
                "stream=codec_type,codec_name,width,height,sample_rate:format=duration",
                "-of",
                "json",
                str(mp4),
            ],
            text=True,
        )
        info = json.loads(probe_raw)
        streams = info.get("streams", [])
        fmt_dur = float(info.get("format", {}).get("duration", 0))

        vstream = next((s for s in streams if s.get("codec_type") == "video"), None)
        astream = next((s for s in streams if s.get("codec_type") == "audio"), None)
        exp_w, exp_h = (1920, 1080) if job.aspect == "16:9" else (1080, 1920)

        if not vstream or vstream.get("width") != exp_w or vstream.get("height") != exp_h or vstream.get("codec_name") != "h264":
            errors.append(f"BAD VIDEO STREAM ({mp4.name}): {vstream}")
            continue
        if not astream or astream.get("codec_name") != "aac":
            errors.append(f"BAD AUDIO STREAM ({mp4.name}): {astream}")
            continue
        if fmt_dur < 8.0:
            errors.append(f"SHORT DURATION ({fmt_dur:.2f}s): {mp4.name}")
            continue

        expected_dur = sum(measure_duration_sec(resolve_audio_path(t)) for t in job.audio_tracks)
        if abs(fmt_dur - expected_dur) > 1.5:
            errors.append(f"AV DRIFT ({mp4.name}): video={fmt_dur:.2f}s vs audio={expected_dur:.2f}s")
            continue

        ok_count += 1
        print(
            f"[OK] {mp4.name:38s} | {job.aspect:4s} {exp_w}x{exp_h} | {fmt_dur:6.2f}s | {size_bytes/1024/1024:5.2f} MB"
        )

    print(f"\nVerification Summary: {ok_count}/{expected_count} rendered MP4 files verified cleanly.")
    if errors:
        print("FAILURES:")
        for e in errors:
            print("  -", e)
        return False
    return True


def main() -> None:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    parser = argparse.ArgumentParser(description="LMS Yemen Master & Viral Reel Video Renderer (Pillow + FFmpeg)")
    parser.add_argument("--all", action="store_true", help="Render all 28 videos (9 Masters + 18 Viral Reels + EP09 Opt-In Reel)")
    parser.add_argument("--episode", type=str, help="Render specific video ID or prefix (e.g. EP09 or EP00_MASTER_16x9)")
    parser.add_argument("--verify-outputs", action="store_true", help="Verify all 28 rendered MP4 files via ffprobe")
    parser.add_argument("--list", action="store_true", help="List all 28 video specs without rendering")
    parser.add_argument("--workers", type=int, default=3, help="Parallel FFmpeg worker threads (default: 3)")
    parser.add_argument("--skip-existing", action="store_true", help="Skip videos whose valid MP4 output already exists")
    args = parser.parse_args()

    ensure_raqm_support()
    catalog = get_video_catalog()

    if args.list:
        for idx, job in enumerate(catalog, 1):
            print(f"{idx:02d}. [{job.output_subdir:7s} | {job.aspect}] {job.video_id} <- {','.join(job.audio_tracks)}")
        print(f"Total jobs: {len(catalog)}")
        return

    if args.verify_outputs:
        ok = verify_rendered_outputs(catalog)
        sys.exit(0 if ok else 1)

    if args.episode:
        target = args.episode.strip().upper()
        selected = [j for j in catalog if j.video_id.upper() == target or j.video_id.upper().startswith(target)]
        if not selected:
            print(f"No video matching '{args.episode}'. Available IDs: {[j.video_id for j in catalog]}")
            sys.exit(1)
    elif args.all:
        selected = catalog
    else:
        parser.print_help()
        return

    if args.skip_existing:
        filtered: List[VideoJob] = []
        for j in selected:
            out_dir = MASTERS_DIR if j.output_subdir == "masters" else REELS_DIR
            mp4 = out_dir / f"{j.video_id}.mp4"
            if mp4.exists() and mp4.stat().st_size > 50_000:
                print(f"[SKIP] {mp4.name} already exists ({mp4.stat().st_size / 1024 / 1024:.2f} MB)")
            else:
                filtered.append(j)
        selected = filtered

    if not selected:
        print("Nothing left to render; running verification...")
        ok = verify_rendered_outputs(catalog)
        sys.exit(0 if ok else 1)

    workers = max(1, min(args.workers, len(selected)))
    print(f"Rendering {len(selected)} LMS Yemen video(s) with {workers} worker(s) via Pillow (libraqm) + FFmpeg...")
    with ThreadPoolExecutor(max_workers=workers) as pool:
        future_map = {pool.submit(render_single_video, job): job for job in selected}
        done_count = 0
        for fut in as_completed(future_map):
            job = future_map[fut]
            out = fut.result()
            done_count += 1
            print(f"[{done_count}/{len(selected)}] Saved {out.name} ({out.stat().st_size / 1024 / 1024:.2f} MB)")

    if args.all:
        ok = verify_rendered_outputs(catalog)
        sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
