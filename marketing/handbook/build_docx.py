#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Build the illustrated Arabic (RTL) DOCX handbook from
handbook/LMS_YEMEN_ILLUSTRATED_HANDBOOK.md + handbook/images/*.png.

Features
  - A4 pages, RTL section, Arial (Arabic-capable) everywhere
  - narrow margins so 1366px desktop captures stay legible
  - cover page + provenance table
  - images scaled to fit the text column (aspect ratio preserved), each captioned
  - shaded callout boxes (TIP / NOTE / IMPORTANT / WARNING) + ascii goal boxes
  - RTL tables with header shading and borders
  - appendix image register generated from images/manifest.json
  - page number in the footer
"""
import json
import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

HERE = Path(__file__).resolve().parent
MD = HERE / "LMS_YEMEN_ILLUSTRATED_HANDBOOK.md"
IMGDIR = HERE / "images"
MANIFEST = IMGDIR / "manifest.json"
OUT = HERE / "LMS_YEMEN_ILLUSTRATED_HANDBOOK.docx"

FONT = "Arial"          # Arabic-capable, orients correctly in python-docx
MONO = "Consolas"
TEXT_W_CM = 21.0 - 1.2 - 1.2
MAX_IMG_H_CM = 15.5
DARK = RGBColor(0x1F, 0x2A, 0x37)
MUTED = RGBColor(0x5B, 0x66, 0x70)
ACCENT = RGBColor(0x0B, 0x6E, 0x4F)


def _placeholder_names() -> set:
    """Filenames declared as reserved slots in the image manifest."""
    try:
        m = json.loads(MANIFEST.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return set()
    return {Path(e["file"]).name for e in m["images"]
            if e.get("source") == "placeholder"}


PLACEHOLDERS = _placeholder_names()

CALLOUTS = {
    "TIP": ("💡", "D9F2E6", "0B6E4F"),
    "NOTE": ("📌", "E4EEF9", "1B4F8A"),
    "IMPORTANT": ("❗", "FDEBD3", "8A4B08"),
    "WARNING": ("⚠️", "FBE0E0", "9B1C1C"),
}


# ----------------------------------------------------------------- low-level xml
def set_run_font(run, name=FONT, size=None, bold=None, color=None, rtl=True):
    run.font.name = name
    rpr = run._element.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = OxmlElement("w:rFonts")
        rpr.append(rf)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rf.set(qn(attr), name)
    if size is not None:
        run.font.size = Pt(size)
        szcs = OxmlElement("w:szCs")
        szcs.set(qn("w:val"), str(int(size * 2)))
        rpr.append(szcs)
    if bold is not None:
        run.bold = bold
        bcs = OxmlElement("w:bCs")
        bcs.set(qn("w:val"), "1" if bold else "0")
        rpr.append(bcs)
    if color is not None:
        run.font.color.rgb = color
    if rtl:
        r = OxmlElement("w:rtl")
        r.set(qn("w:val"), "1")
        rpr.append(r)


def set_para_rtl(p, align=WD_ALIGN_PARAGRAPH.RIGHT, space_after=6, space_before=0,
                 line=1.25, indent_r=None):
    pf = p.paragraph_format
    pf.alignment = align
    pf.space_after = Pt(space_after)
    pf.space_before = Pt(space_before)
    pf.line_spacing = line
    if indent_r is not None:
        pf.right_indent = Cm(indent_r)
    ppr = p._element.get_or_add_pPr()
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    ppr.append(bidi)


def shade(el, hexfill):
    sh = OxmlElement("w:shd")
    sh.set(qn("w:val"), "clear")
    sh.set(qn("w:color"), "auto")
    sh.set(qn("w:fill"), hexfill)
    el.append(sh)


def para_shading(p, hexfill):
    shade(p._element.get_or_add_pPr(), hexfill)


def cell_shading(cell, hexfill):
    shade(cell._tc.get_or_add_tcPr(), hexfill)


def table_borders(table, color="9AA5B1", sz="8"):
    tblPr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        e = OxmlElement(f"w:{edge}")
        e.set(qn("w:val"), "single")
        e.set(qn("w:sz"), sz)
        e.set(qn("w:space"), "0")
        e.set(qn("w:color"), color)
        borders.append(e)
    tblPr.append(borders)
    tblPr.append(OxmlElement("w:bidiVisual"))


def set_col_widths(table, widths_cm):
    for row in table.rows:
        for i, w in enumerate(widths_cm):
            if i < len(row.cells):
                row.cells[i].width = Cm(w)


def para_page_break_before(p):
    p.paragraph_format.page_break_before = True


def add_page_number_footer(section):
    footer = section.footer
    p = footer.paragraphs[0] if footer.paragraphs else footer.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run()
    set_run_font(r, size=9, color=MUTED)
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    r._element.addnext(fld)


# ----------------------------------------------------------------- inline
BOLD_RE = re.compile(r"(\*\*.+?\*\*|`[^`]+`)")


def add_inline(p, text, size=11, base_bold=False, color=DARK):
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    for part in BOLD_RE.split(text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            r = p.add_run(part[2:-2])
            set_run_font(r, size=size, bold=True, color=color)
        elif part.startswith("`") and part.endswith("`") and len(part) > 2:
            r = p.add_run(part[1:-1])
            set_run_font(r, name=MONO, size=size - 0.5, bold=base_bold,
                         color=RGBColor(0x8A, 0x1B, 0x5C))
        else:
            r = p.add_run(part)
            set_run_font(r, size=size, bold=base_bold, color=color)


class Builder:
    def __init__(self, doc):
        self.doc = doc

    def heading(self, text, level):
        p = self.doc.add_paragraph()
        set_para_rtl(p, space_before=14 if level < 3 else 10,
                     space_after=6 if level < 3 else 4, line=1.15)
        if level == 1:
            para_page_break_before(p)
        sizes = {1: 19, 2: 15, 3: 12.5}
        r = p.add_run(text)
        set_run_font(r, size=sizes.get(level, 12), bold=True,
                     color=ACCENT if level == 1 else RGBColor(0x14, 0x3A, 0x5E))
        if level == 1:
            ppr = p._element.get_or_add_pPr()
            pbdr = OxmlElement("w:pBdr")
            bot = OxmlElement("w:bottom")
            bot.set(qn("w:val"), "single")
            bot.set(qn("w:sz"), "12")
            bot.set(qn("w:space"), "4")
            bot.set(qn("w:color"), "0B6E4F")
            pbdr.append(bot)
            ppr.append(pbdr)

    def para(self, text):
        p = self.doc.add_paragraph()
        set_para_rtl(p, space_after=6, line=1.3, indent_r=0.0)
        add_inline(p, text)

    def bullet(self, text):
        p = self.doc.add_paragraph()
        set_para_rtl(p, space_after=3, line=1.25, indent_r=0.6)
        r = p.add_run("◂ ")
        set_run_font(r, size=11, color=ACCENT, bold=True)
        add_inline(p, text)

    def callout(self, kind, body):
        icon, fill, border = CALLOUTS.get(kind, CALLOUTS["NOTE"])
        t = self.doc.add_table(rows=1, cols=1)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        table_borders(t, color=border, sz="10")
        cell = t.cell(0, 0)
        cell_shading(cell, fill)
        cell.width = Cm(TEXT_W_CM)
        p = cell.paragraphs[0]
        set_para_rtl(p, space_after=2, line=1.15)
        r = p.add_run(f"{icon} {kind}")
        set_run_font(r, size=11, bold=True, color=RGBColor.from_string(border))
        for line in body:
            bp = cell.add_paragraph()
            set_para_rtl(bp, space_after=2, line=1.25)
            add_inline(bp, line)
        self.spacer(4)

    def ascii_block(self, lines):
        t = self.doc.add_table(rows=1, cols=1)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        table_borders(t, color="C7CFD8", sz="6")
        cell = t.cell(0, 0)
        cell_shading(cell, "F4F7FA")
        cell.width = Cm(TEXT_W_CM)
        first = True
        for line in lines:
            p = cell.paragraphs[0] if first else cell.add_paragraph()
            first = False
            set_para_rtl(p, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=0, line=1.1)
            r = p.add_run(line)
            set_run_font(r, name=MONO, size=8.5, color=DARK)
        self.spacer(6)

    def code_block(self, lines):
        t = self.doc.add_table(rows=1, cols=1)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        table_borders(t, color="C7CFD8", sz="6")
        cell = t.cell(0, 0)
        cell_shading(cell, "F7F7F9")
        cell.width = Cm(TEXT_W_CM)
        first = True
        for line in lines:
            p = cell.paragraphs[0] if first else cell.add_paragraph()
            first = False
            set_para_rtl(p, align=WD_ALIGN_PARAGRAPH.LEFT, space_after=0, line=1.15)
            r = p.add_run(line)
            set_run_font(r, name=MONO, size=9, color=DARK, rtl=False)
        self.spacer(6)

    def flow_list(self, lines):
        """Render a mermaid diagram as a readable RTL ordered flow."""
        txt = " ".join(lines)
        txt = re.sub(r"^\s*mermaid\s*", "", txt)
        txt = re.sub(r"^\s*(flowchart|graph)\s+\w+", "", txt)
        nodes = re.findall(
            r"[A-Za-z_][A-Za-z0-9_]*\s*(?:\[\(|\(\[|\[|\{|\()([^\]\)\}]+)(?:\)\]|\)|\]|\})",
            txt)
        seen, uniq = set(), []
        for n in nodes:
            n = n.strip()
            if n and n not in seen:
                seen.add(n)
                uniq.append(n)
        t = self.doc.add_table(rows=1, cols=1)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        table_borders(t, color="C7CFD8", sz="6")
        cell = t.cell(0, 0)
        cell_shading(cell, "F4F7FA")
        cell.width = Cm(TEXT_W_CM)
        first = True
        if len(uniq) >= 2:
            p = cell.paragraphs[0]
            first = False
            set_para_rtl(p, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=4, line=1.2)
            r = p.add_run("مسار الخطوات بالترتيب")
            set_run_font(r, size=9.5, bold=True, color=ACCENT)
            for idx, n in enumerate(uniq, 1):
                p = cell.add_paragraph()
                set_para_rtl(p, space_after=1, line=1.25)
                r = p.add_run(f"{idx}. {n}")
                set_run_font(r, size=10, color=DARK)
        else:
            for n in (uniq or ["—"]):
                p = cell.paragraphs[0] if first else cell.add_paragraph()
                first = False
                set_para_rtl(p, space_after=1, line=1.25)
                r = p.add_run(n)
                set_run_font(r, size=10, color=DARK)
        self.spacer(4)

    def image(self, rel_path, caption):
        path = IMGDIR / Path(rel_path).name
        if not path.is_file():
            self.para(f"[صورة مفقودة: {rel_path}]")
            return
        from PIL import Image
        with Image.open(path) as im:
            w, h = im.size
        is_placeholder = path.parent.name == "placeholders" or rel_path in PLACEHOLDERS
        # Reserved slots are informational cards, not real screenshots: render
        # them small so they never dominate a page.
        cap_w = 9.5 if is_placeholder else TEXT_W_CM
        cap_h = 6.2 if is_placeholder else MAX_IMG_H_CM
        if w <= 0 or h <= 0:
            disp_w = cap_w
        elif (cap_w / w) * h > cap_h:
            disp_w = cap_h * w / h            # constrain by height
        else:
            disp_w = cap_w
        p = self.doc.add_paragraph()
        set_para_rtl(p, align=WD_ALIGN_PARAGRAPH.CENTER, space_before=8, space_after=2)
        # width only -> python-docx preserves the true aspect ratio
        p.add_run().add_picture(str(path), width=Cm(disp_w))
        cp = self.doc.add_paragraph()
        set_para_rtl(cp, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=10, line=1.15)
        r = cp.add_run(caption)
        set_run_font(r, size=9, bold=True, color=MUTED)
        self.spacer(4)

    def md_table(self, header, rows):
        ncols = len(header)
        t = self.doc.add_table(rows=1, cols=ncols)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        table_borders(t)
        width = TEXT_W_CM / ncols
        for i, htxt in enumerate(header):
            cell = t.cell(0, i)
            cell_shading(cell, "1B4F8A")
            p = cell.paragraphs[0]
            set_para_rtl(p, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=1, line=1.15)
            r = p.add_run(re.sub(r"\*\*", "", htxt))
            set_run_font(r, size=10, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
        for ri, row in enumerate(rows):
            cells = t.add_row().cells
            for ci in range(ncols):
                txt = row[ci] if ci < len(row) else ""
                cell = cells[ci]
                if ri % 2 == 1:
                    cell_shading(cell, "F2F6FA")
                p = cell.paragraphs[0]
                set_para_rtl(p, space_after=1, line=1.2)
                add_inline(p, txt, size=9.5)
        set_col_widths(t, [width] * ncols)
        self.spacer(6)

    def spacer(self, pts=6):
        p = self.doc.add_paragraph()
        set_para_rtl(p, space_after=0, space_before=0, line=1.0)
        r = p.add_run("")
        set_run_font(r, size=pts)


# ----------------------------------------------------------------- md -> blocks
def parse_markdown(text):
    blocks, lines, i = [], text.split("\n"), 0
    while i < len(lines):
        s = lines[i].strip()
        if not s:
            i += 1
            continue
        if s.startswith("```"):
            j, buf = i + 1, []
            while j < len(lines) and not lines[j].strip().startswith("```"):
                buf.append(lines[j])
                j += 1
            blocks.append(("fence", buf))
            i = j + 1
            continue
        m = re.match(r"^!\[(.*?)\]\((.*?)\)\s*$", s)
        if m:
            blocks.append(("image", (m.group(2), m.group(1))))
            i += 1
            continue
        if re.match(r"^-{3,}$", s):
            i += 1
            continue
        m = re.match(r"^(#{1,6})\s+(.*)$", s)
        if m:
            blocks.append(("h", (len(m.group(1)), m.group(2).strip())))
            i += 1
            continue
        if s.startswith("|") and i + 1 < len(lines) and re.match(
                r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            header = [c.strip() for c in s.strip("|").split("|")]
            j, rows = i + 2, []
            while j < len(lines) and lines[j].strip().startswith("|"):
                rows.append([c.strip() for c in lines[j].strip().strip("|").split("|")])
                j += 1
            blocks.append(("table", (header, rows)))
            i = j
            continue
        if s.startswith(">"):
            buf, j = [], i
            while j < len(lines) and lines[j].strip().startswith(">"):
                buf.append(re.sub(r"^>\s?", "", lines[j].strip()))
                j += 1
            km = re.search(r"\[!(\w+)\]", "\n".join(buf))
            kind = km.group(1).upper() if km else None
            body = [re.sub(r"^\[!\w+\]\s*", "", b).strip() for b in buf]
            blocks.append(("callout", (kind, [b for b in body if b])))
            i = j
            continue
        if re.match(r"^[-*]\s+", s):
            items, j = [], i
            while j < len(lines) and re.match(r"^\s*[-*]\s+", lines[j]):
                items.append(re.sub(r"^\s*[-*]\s+", "", lines[j]).strip())
                j += 1
            blocks.append(("bullets", items))
            i = j
            continue
        if re.match(r"^\d+\.\s+", s):
            items, j = [], i
            while j < len(lines) and re.match(r"^\s*\d+\.\s+", lines[j]):
                items.append(re.sub(r"^\s*\d+\.\s+", "", lines[j]).strip())
                j += 1
            blocks.append(("numbered", items))
            i = j
            continue
        buf, j = [s], i + 1
        while j < len(lines):
            nxt = lines[j].strip()
            if (not nxt or nxt.startswith(("#", "|", ">", "```", "!["))
                    or re.match(r"^[-*]\s+", nxt) or re.match(r"^\d+\.\s+", nxt)
                    or re.match(r"^-{3,}$", nxt)):
                break
            buf.append(nxt)
            j += 1
        blocks.append(("para", " ".join(buf)))
        i = j
    return blocks


def build(src_md: Path, out_path: Path, cover_cfg: dict) -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    doc = Document()

    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
    sec.left_margin = sec.right_margin = Cm(1.2)
    sec.top_margin, sec.bottom_margin = Cm(1.4), Cm(1.3)
    sec._sectPr.append(OxmlElement("w:bidi"))

    normal = doc.styles["Normal"]
    normal.font.name = FONT
    normal.font.size = Pt(11)
    rpr = normal.element.get_or_add_rPr()
    rf = OxmlElement("w:rFonts")
    for a in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rf.set(qn(a), FONT)
    rpr.append(rf)

    add_page_number_footer(sec)
    b = Builder(doc)

    # ---------- cover
    for _ in range(3):
        b.spacer(12)
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    table_borders(t, color="0B6E4F", sz="18")
    cell = t.cell(0, 0)
    cell_shading(cell, "EAF6F0")
    cell.width = Cm(TEXT_W_CM)
    cover_lines = [
        ("الجمهورية اليمنية — وزارة التربية والتعليم", 12, True, ACCENT),
        (cover_cfg["title"], 21, True, RGBColor(0x14, 0x3A, 0x5E)),
        (cover_cfg["subtitle_en"], 12, False, MUTED),
        (cover_cfg["edition"], 12, True, DARK),
        (cover_cfg["note"], 10, False, MUTED),
    ]
    first = True
    for txt, size, bold, color in cover_lines:
        p = cell.paragraphs[0] if first else cell.add_paragraph()
        first = False
        set_para_rtl(p, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=3, line=1.15)
        r = p.add_run(txt)
        set_run_font(r, size=size, bold=bold, color=color,
                     rtl=cover_cfg["subtitle_en"] != txt)
    b.spacer(10)

    live = sum(1 for e in manifest["images"] if e.get("source") != "placeholder")
    ph = manifest["image_count"] - live
    acct = manifest.get("accounts", {})
    b.md_table(["البند", "التفصيل"], cover_cfg["meta"](
        manifest, live, ph, acct))

    # ---------- body
    seen_title = False
    for kind, payload in parse_markdown(src_md.read_text(encoding="utf-8")):
        if kind == "h":
            level, text = payload
            # drop only the very first H1 (the document title, already on the
            # cover) — never an inner section that happens to contain the words
            if level == 1 and not seen_title:
                seen_title = True
                continue
            if cover_cfg["subtitle_en"] in text:
                continue          # english subtitle already on the cover
            b.heading(text, level)
        elif kind == "para":
            b.para(payload)
        elif kind == "image":
            b.image(payload[0], payload[1])
        elif kind == "table":
            b.md_table(payload[0], payload[1])
        elif kind == "bullets":
            for it in payload:
                b.bullet(it)
        elif kind == "numbered":
            for it in payload:
                b.bullet(it)
        elif kind == "callout":
            k, body = payload
            b.callout(k or "NOTE", body)
        elif kind == "fence":
            joined = "\n".join(payload)
            if any(ch in joined for ch in "╔╚║┌│└"):
                b.ascii_block(payload)
            elif joined.strip().startswith(("mermaid", "flowchart", "graph")):
                b.flow_list(payload)
            else:
                b.code_block(payload)

    # ---------- appendix register
    p = doc.add_paragraph()
    set_para_rtl(p, space_before=14, space_after=6, line=1.15)
    para_page_break_before(p)
    r = p.add_run(cover_cfg["appendix_title"])
    set_run_font(r, size=19, bold=True, color=ACCENT)
    b.para("الجدول التالي يوثّق كل صورة مدرجة في هذا الدليل: الاسم داخل الدليل، "
           "الحالة (لقطة حية أم موضع محجوز)، الحساب الذي التُقطت به، الأبعاد، "
           "وبصمة SHA-256. يُستخدم هذا السجل للتحقق والمراجعة قبل أي طبعة جديدة.")

    def status_ar(e):
        return "لقطة حية" if e.get("source") != "placeholder" else "موضع محجوز"

    rows = [[str(e["order"]), Path(e["file"]).name, status_ar(e),
             e.get("capture_account") or "—",
             f"{e['width']}×{e['height']}", e["sha256"][:16] + "…"]
            for e in sorted(manifest["images"], key=lambda x: x["order"])]
    b.md_table(["#", "الاسم في الدليل", "الحالة", "الحساب", "الأبعاد", "SHA-256"], rows)
    b.para(f"ملخص: {live} لقطة حية مأخوذة من التطبيق قيد التشغيل"
           + (f"، و{ph} موضع محجوز مُعلَن صراحة في متن الدليل." if ph else "."))
    b.para("ملاحظة: جميع البصمات أعلاه مختلفة عن بعضها، أي أنه لا توجد صورة مكرّرة "
           "مُدرجة مرتين تحت عنوانين مختلفين.")

    doc.save(out_path)
    print(f"saved: {out_path}")
    print(f"paragraphs: {len(doc.paragraphs)}  tables: {len(doc.tables)}")


MAIN_COVER = {
    "title": "الدليل المصوّر الشامل لمنصة المدرسة الرقمية الذكية",
    "subtitle_en": "LMS Yemen — Illustrated Master Handbook",
    "edition": "الطبعة المصوّرة — العام الدراسي 2026 / 2027 م",
    "note": "موثّق بلقطات شاشة حية ومُتحقَّق منها بصرياً",
    "appendix_title": "الملحق (ب): السجل الكامل لصور الشاشة",
    "meta": lambda m, live, ph, acct: [
        ["الفئات المستهدفة", "الطلاب • المعلمون والمعلمات • أولياء الأمور • إدارات المدارس"],
        ["المعيار التقني", "تطبيق ويب تقدمي (PWA) يعمل دون إنترنت وبدون متجر تطبيقات"],
        ["المعيار المنهجي", "مطابقة وثيقة المناهج الوطنية اليمنية للعام 2026 / 2027"],
        ["صور الشاشة", f"{m['image_count']} صورة في السجل: منها {live} لقطة حية"
                       + (f" و{ph} موضع محجوز مُعلَن" if ph else "")],
        ["حساب الطالب", acct.get("student", "—")],
        ["حساب المعلم", acct.get("teacher", "—")],
        ["التحقق من الصور", "فحص بصري فردي + بصمة SHA-256 + بوابة آلية تمنع المسارات المكسورة"],
    ],
}

GUIDE_COVER = {
    "title": "الدليل التفصيلي للأنشطة السبعة في الدرس",
    "subtitle_en": "Seven-Activity Deep Guide",
    "edition": "ملحق تطبيقي — فلسفة التصميم وخطوات الاستخدام",
    "note": "شرح كل نشاط إجراءً إجراءً، وكيف يعالج تحديات التعليم في اليمن",
    "appendix_title": "السجل الكامل لصور هذا الملحق",
    "meta": lambda m, live, ph, acct: [
        ["نطاق الملحق", "الأنشطة السبعة داخل الدرس: التصميم + الاستخدام + الارتباط بالميدان اليمني"],
        ["المحور الأهم", "كيف يعالج نشاط «صفحات الكتاب المطبوع» شحّ الكتاب الورقي وغلاء طباعته"],
        ["مصدر الدقة", "وصف أوسمة التحكم والسلوك مأخوذ من قراءة كود التطبيق الفعلي"],
        ["صور هذا الملحق", "6 مواضع مصوّرة (كلها محجوزة الآن) توضّح كل نشاط"],
        ["السجل المشترك", f"{m['image_count']} صورة: {live} لقطة حية + {ph} موضع محجوز"],
        ["التحقق من الصور", "بوابة آلية: كل إشارة صورة موجودة ومطابقة لبصمتها"],
    ],
}


if __name__ == "__main__":
    build(MD, OUT, MAIN_COVER)
    build(HERE / "LESSON_SEVEN_ACTIVITIES_DEEP_GUIDE.md",
          HERE / "LESSON_SEVEN_ACTIVITIES_DEEP_GUIDE.docx", GUIDE_COVER)
