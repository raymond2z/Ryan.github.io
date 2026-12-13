"""Build the A4 handouts with Python, ReportLab, BeautifulSoup and fontTools.
Set DERBY_FONTS to the Noto Sans and Noto Sans TC font directory if needed.
"""
from io import BytesIO
import os
from pathlib import Path
import re

from bs4 import BeautifulSoup
from fontTools import subset
from fontTools.ttLib import TTFont as SourceFont
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

here = Path(__file__).resolve().parent
out = here / "output/pdf"
out.mkdir(parents=True, exist_ok=True)
fonts = Path(os.environ.get("DERBY_FONTS", "C:/Windows/Fonts"))
source = (here / "lesson.html").read_text(encoding="utf-8")
lesson = BeautifulSoup(source, "html.parser")
W, H = A4
left, right = 36, W - 36
width = right - left
ink = "#173441"
green = "#126253"
muted = "#3F5660"
edge = "#90A8AB"
tint = "#EDF5F1"
blue = "#175F86"
gold = "#89531B"


def register_fonts():
    for name in ("Regular", "Bold"):
        pdfmetrics.registerFont(TTFont(name, str(fonts / f"NotoSans-{name}.ttf")))
    # Select the used characters before instancing the large variable font.
    # PDF text is embedded as two static TrueType subsets, independent of the OS.
    font = SourceFont(fonts / "NotoSansTC-VF.ttf")
    chars = source + Path(__file__).read_text(encoding="utf-8")
    selection = subset.Subsetter()
    selection.populate(text=chars + "".join(map(chr, range(32, 127))))
    selection.subset(font)
    for style, weight in (("Regular", 410), ("Bold", 700)):
        local = instantiateVariableFont(font, {"wght": weight}, inplace=False, updateFontNames=False)
        # Keep the two static faces distinct in the PDF font registry.
        for record in local["name"].names:
            if record.nameID == 6:
                record.string = ("DerbyTC-" + style).encode(record.getEncoding())
        stream = BytesIO()
        local.save(stream)
        stream.seek(0)
        pdfmetrics.registerFont(TTFont("TC" + style, stream))


def pick(en, tc):
    return tc if zh else en


def copy(el):
    return (el.get("data-zh") if zh and el.has_attr("data-zh") else el.get_text(strip=True)).replace("–", "-").replace("　","  ")


def face(bold=False):
    return ("TC" if zh else "") + ("Bold" if bold else "Regular")


def size(text, pt, bold=False):
    return pdfmetrics.stringWidth(text, face(bold), pt)


def put(x, y, text, pt=10.5, bold=False, color=ink, align="left", limit=None):
    f = face(bold)
    missing = {c for c in text if ord(c) not in pdfmetrics.getFont(f).face.charWidths}
    if missing:
        raise ValueError(f"Missing glyphs {missing} for {f}")
    length = size(text, pt, bold)
    if limit and length > limit + .1:
        raise ValueError(f"Line too wide, {length:.1f} for {limit} in {text}")
    pdf.setFont(f, pt)
    pdf.setFillColor(HexColor(color))
    offset = {"left": 0, "center": length / 2, "right": length}[align]
    pdf.drawString(x - offset, H - y, text)


def wrap(text, line_width, pt=10.5, bold=False):
    words = re.findall(r"[A-Za-z0-9.]+|.", text) if zh else text.split()
    line, result = "", []
    for word in words:
        extra = ("" if zh or not line else " ") + word
        if line and size(line + extra, pt, bold) > line_width:
            if word in "。、，！）？」" and len(line) > 1:
                result.append(line[:-1].strip())
                line = line[-1] + word
            else:
                result.append(line.strip())
                line = word.strip()
        else:
            line += extra
    if line:
        result.append(line.strip())
    return result


def paragraph(x, y, text, line_width=width, pt=10.5, lead=14, color=muted, bold=False):
    for line in wrap(text, line_width, pt, bold):
        put(x, y, line, pt, bold, color, limit=line_width)
        y += lead
    return y


def line(x1, y1, x2, y2, color=edge, stroke=.7):
    pdf.setStrokeColor(HexColor(color))
    pdf.setLineWidth(stroke)
    pdf.line(x1, H-y1, x2, H-y2)


def box(x, y, w, h, fill=None, stroke=None, radius=5):
    if fill:
        pdf.setFillColor(HexColor(fill))
    if stroke:
        pdf.setStrokeColor(HexColor(stroke))
        pdf.setLineWidth(.7)
    pdf.roundRect(x, H-y-h, w, h, radius, stroke=int(bool(stroke)), fill=int(bool(fill)))


def heading(label, title, page):
    box(left, 28, 21, 21, green)
    put(left+10.5, 43.3, "D", 13, True, "#FFFFFF", "center")
    put(left+29, 43, "DERBY / LAB", 11, True, ink)
    put(right, 43, label, 10.5, True, green, "right")
    put(left, 81, title, 23, True, ink, limit=width)
    line(left, 800, right, 800, stroke=.65)
    put(left, 817, pick("DERBY LAB   /   GRADE 4 ENGINEERING", "小車實驗室   /   小四工程探究"), 8.6, True, green)
    put(right, 817, page, 9, True, muted, "right")


def identity(y):
    for i, name in enumerate([pick("Class", "班別"), pick("Team", "組別"), pick("Date", "日期")]):
        x = left + i*180
        put(x, y, name, 10.5, True)
        line(x + size(name, 10.5, True) + 10, y+2, x + 161, y+2)


def section(n, y, text):
    put(left, y, f"{n:02d}", 12, True, green)
    put(left+26, y, text, 13, True, ink, limit=width-26)


def car(x, y, mm, title, color):
    # Scaled side view. 140 mm body, 100 mm axle spacing and 40 mm wheels.
    k = 1.06
    r = 20*k
    body = y-mm*k
    put(x, y-60, title, 11, True, color)
    line(x, y, x+232, y, ink, 1)
    box(x+5, body-18, 140*k, 18, tint, color, 2)
    line(x+8, body-4, x+150, body-4, color, 1.4)
    for dx in (20, 120):
        cx = x+5+dx*k
        pdf.setStrokeColor(HexColor(ink))
        pdf.setFillColor(HexColor("#FFFFFF"))
        pdf.setLineWidth(1.4)
        pdf.circle(cx, H-y+r, r, fill=1)
        pdf.setLineWidth(.6)
        pdf.circle(cx, H-y+r, r-4)
        pdf.setFillColor(HexColor(ink))
        pdf.circle(cx, H-y+r, 2.6, fill=1)
    line(x+158, body, x+179, body, color)
    line(x+170, body, x+170, y, color, 1.1)
    for sign, start in ((1, body), (-1, y)):
        for d in (-3, 3):
            line(x+170, start, x+170+d, start+sign*4, color, 1)
    put(x+184, y-4, f"{mm} mm", 10.5, True, color)

def grid(y, labels, widths, row_height=26):
    head, total = 22, 22 + 2*row_height
    box(left, y, width, head, tint, radius=0)
    box(left, y, width, total, None, edge, radius=0)
    for j in (0, 1):
        at = y+head+j*row_height
        line(left, at, right, at)
        put(left+10, at+row_height/2+4, ("A  /  14 mm", "B  /  18 mm")[j], 10.2, True)
    x = left
    for i, (label, w) in enumerate(zip(labels, widths)):
        if i:
            line(x, y, x, y+total)
        put(x+9, y+15, label, 9.7, True, green, limit=w-13)
        x += w


def worksheet():
    title = pick("My engineering worksheet", "我的工程工作紙")
    pdf.setTitle("Derby Lab | " + title)
    heading(pick("STUDENT   /   CLEAR THE BEND", "學生用   /   過彎挑戰"), title, "1 / 1")
    identity(107)
    section(1, 139, pick("Which car will touch the guide? Why?", "哪輛車會碰到導軌？為甚麼？"))
    put(left, 158, pick("Use 40 mm wheels, a 100 mm wheelbase and a 140 mm body. Only the clearance changes.",
                        "輪徑 40 mm、軸距 100 mm、車長 140 mm。只改離地高度。"), color=muted, limit=width)
    car(43, 241, 14, pick("Car A", "A 車"), blue)
    car(316, 241, 18, pick("Car B", "B 車"), green)
    put(left, 270, pick("My prediction", "我的預測"), 10.5, True)
    line(left+90, 272, right, 272)
    line(left, 296, right, 296)
    section(2, 326, pick("Test both cars on the original track", "使用原裝賽道測試兩輛車"))
    put(left, 344, pick("Start from rest. Pause where the nose gets closest to the guide.", "從靜止放車，車頭最接近導軌時暫停。"), color=muted)
    grid(356, [pick("Design", "設計"), pick("Clear, contact or too close?", "通過、碰軌或太接近？"),
               pick("Min. gap (mm)", "最小間隙（mm）"), pick("Part and position (m)", "部位和位置（m）")],
         [85, 166, 113, 159])
    section(3, 459, pick("Check a real car or draw a side view", "用實車檢查或畫側視圖"))
    paragraph(left, 477, pick(
        "Use the same lane and start every time. Write “clear” or “contact” and where. Without a car, leave the table blank. Draw car B’s wheel and mark how far the axle centre is above the underside.",
        "每次使用同一車道及起點。寫下有否碰軌及位置。沒有實車請留空，改畫 B 車的車輪，標示軸心比車底高多少。"))
    grid(503, [pick("Real car", "實車"), pick("Release 1", "第 1 次"), pick("Release 2", "第 2 次"),
               pick("Release 3", "第 3 次")], [85, 146, 146, 146])
    box(left, 586, width, 77, stroke=edge, radius=3)
    put(left+10, 602, pick("Sketch or notes", "附註圖或筆記"), 9.5, True, muted)
    section(4, 689, pick("Which design would you choose? Use a number or a sketch.", "你會選哪個設計？以數字或圖畫說明。"))
    for pos in (713, 735):
        line(left, pos, right, pos)
    put(left, 756, pick("What is still uncertain? What would you change or check next?", "還有甚麼未能確定？下一次會改動或檢查甚麼？"), 11, True)
    line(left, 782, right, 782)
    pdf.showPage()


def plan():
    article = lesson.select_one("#plan")
    heading(pick("TEACHER   /   80 MINUTES", "教師用   /   80 分鐘"), copy(article.h2), "1 / 2")
    y = paragraph(left, 103, copy(article.select_one(".lead")), pt=11, lead=15)
    assert y <= 145
    for i, box_text in enumerate(article.select(".two > div")):
        x = left + i*268
        box(x, 142, width-268, 116, tint)
        put(x+11, 162, copy(box_text.h3), 11, True, green)
        end = paragraph(x+11, 179, copy(box_text.p), width-290, pt=pick(9.7, 10.8), lead=pick(12.9, 16))
        assert end < 270, end
    y = 277
    for period in article.select(".timeline section"):
        put(left, y, copy(period.b), 11, True, green)
        put(left+70, y, copy(period.h3), 12.5, True)
        y = paragraph(left+70, y+16, copy(period.p), width-70,
                      pt=pick(10.1, 11.4), lead=pick(13.0, 16.7))
        line(left, y+1, right, y+1, "#CEDCD7")
        y += pick(17, 23)
    assert y - pick(16, 22) < 641, y
    box(left, 647, width, 139, "#FAF4E4")
    aside = article.aside
    put(left+12, 668, copy(aside.h3), 11.7, True, gold)
    y = 686
    for text in aside.find_all("p"):
        y = paragraph(left+12, y, copy(text), width-24, pt=pick(10.2, 11.1), lead=pick(13.8, 16.1))
        y += 4
    assert y <= 799, y
    pdf.showPage()


def rubric():
    article = lesson.select_one("#rubric")
    heading(pick("TEACHER   /   ASSESSMENT", "教師用   /   評量"), copy(article.h2), "2 / 2")
    identity(110)
    paragraph(left, 137, copy(article.select_one(".lead")), pt=10.8, lead=15)
    x = left
    widths = [114, 153, 134, 122]
    y, h = 173, 98
    box(left, y, width, 30, tint, radius=0)
    for cell, w in zip(article.select(".key b"), widths):
        put(x+8, y+19, copy(cell), 9.7, True, green, limit=w-12)
        x += w
    y += 30
    for i, item in enumerate(article.select(".rubric section")):
        if i % 2:
            box(left, y, width, h, "#F5F8F7", radius=0)
        x = left
        line(left, y, right, y, "#B3C8C3")
        for col, (cell, w) in enumerate(zip(item.select("h3, p"), widths)):
            end = paragraph(x+8, y+17, copy(cell), w-15, pt=pick(10.1, 11) if col else 10.6, lead=pick(13.2, 15.4),
                            color=muted if col else ink, bold=col == 0)
            assert end <= y+h+6, (end, y+h)
            if not col:
                put(x+8, y+h-15, "____ / 2", 10.6, True, green)
            x += w
        y += h
    box(left, 173, width, y-173, stroke=edge, radius=0)
    x = left
    for w in widths[:-1]:
        x += w
        line(x, 173, x, y, "#B3C8C3")
    put(left, 622, copy(article.find("h3", recursive=False)), 12.5, True, green)
    for y in (647, 673, 699):
        line(left, y, right, y)
    box(left, 716, width, 69, "#FAF4E4")
    put(left+12, 735, copy(article.aside.h3), 11, True, gold)
    end = paragraph(left+12, 750, copy(article.aside.p), width-24, pt=pick(9.7, 10.5), lead=pick(12.7, 14.1))
    assert end < 795
    pdf.showPage()


if __name__ == "__main__":
    register_fonts()
    for zh in (False, True):
        for name in ("worksheet", "lesson-pack"):
            path = out / (name + pick("", "-zh-Hant") + ".pdf")
            pdf = Canvas(str(path), pagesize=A4, invariant=1, pageCompression=1, lang=pick("en", "zh-Hant"))
            pdf.setAuthor("Derby Lab")
            if name == "worksheet":
                worksheet()
            else:
                pdf.setTitle(pick("Derby Lab | Teacher plan and rubric", "小車實驗室 | 教案與評量規準"))
                plan()
                rubric()
            pdf.save()
            print(path.name, path.stat().st_size)
