#!/usr/bin/env python3
"""
สร้างชุดไอคอน Font Awesome แบบตัดเหลือเฉพาะไอคอนที่แอปใช้จริง
ผลลัพธ์: css/icons.css + assets/fonts/fa-solid-900.woff2 + assets/fonts/fa-regular-400.woff2

ต้องรันใหม่เมื่อเพิ่มไอคอน fa-xxx ที่ยังไม่เคยใช้ (ชุดทดสอบ tests/smoke.js จะแจ้งเตือนถ้าลืม)
วิธีรัน (ต้องมี Node/npm และ Python):
    npm pack @fortawesome/fontawesome-free@6.5.0 && tar xzf fortawesome-fontawesome-free-6.5.0.tgz
    pip install fonttools brotli
    python3 tools/build-icons.py <โฟลเดอร์ package ที่แตกไฟล์ออกมา>
"""
import glob, hashlib, os, re, sys
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FA = sys.argv[1] if len(sys.argv) > 1 else 'package'

def used_names():
    files = [os.path.join(ROOT, 'index.html')] + glob.glob(os.path.join(ROOT, 'js', '*.js')) + \
            [os.path.join(ROOT, f) for f in ('api-service.js', 'data-config.js')]
    names = set()
    for f in files:
        names |= set(re.findall(r'(?<![\w-])fa-([a-z0-9]+(?:-[a-z0-9]+)*)', open(f, encoding='utf-8').read()))
    return names

def main():
    css = open(os.path.join(FA, 'css', 'fontawesome.css'), encoding='utf-8').read()
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    names = used_names()
    rules = re.findall(r'([^{}]+)\{([^{}]*)\}', css)
    icon_re = re.compile(r'^\.fa-([a-z0-9-]+)::before$')
    out, codes, kept = [], set(), set()
    # แยกส่วนที่เป็นไอคอน (.fa-xxx::before { content }) กับส่วนพื้นฐาน (ขนาด, หมุน, ฯลฯ)
    pos = 0
    for m in re.finditer(r'(@[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\})|([^{}@]+)\{([^{}]*)\}', css):
        if m.group(1):
            out.append(re.sub(r'\s+', ' ', m.group(1)).strip())
            continue
        sel, body = m.group(2).strip(), m.group(3)
        sels = [s.strip() for s in sel.split(',')]
        if all(icon_re.match(s) for s in sels):
            keep = [s for s in sels if icon_re.match(s).group(1) in names]
            if keep:
                c = re.search(r'content:\s*"\\([0-9a-f]+)"', body)
                if c: codes.add(int(c.group(1), 16))
                kept |= {icon_re.match(s).group(1) for s in keep}
                out.append(','.join(keep) + '{' + re.sub(r'\s+', ' ', body).strip() + '}')
            continue
        out.append(re.sub(r'\s+', ' ', sel) + '{' + re.sub(r'\s+', ' ', body).strip() + '}')
    fonts_dir = os.path.join(ROOT, 'assets', 'fonts')
    os.makedirs(fonts_dir, exist_ok=True)
    head = [
        ":root,:host{--fa-style-family-classic:'Font Awesome 6 Free';--fa-font-solid:normal 900 1em/1 'Font Awesome 6 Free';--fa-font-regular:normal 400 1em/1 'Font Awesome 6 Free'}",
    ]
    for name, weight in (('fa-solid-900', 900), ('fa-regular-400', 400)):
        opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = []; opts.name_IDs = ['*']; opts.notdef_outline = True
        font = subset.load_font(os.path.join(FA, 'webfonts', name + '.ttf'), opts)
        sub = subset.Subsetter(opts); sub.populate(unicodes=sorted(codes)); sub.subset(font)
        out_path = os.path.join(fonts_dir, name + '.woff2')
        subset.save_font(font, out_path, opts)
        # ?v=<แฮชไฟล์> กันมือถือใช้ไฟล์ฟอนต์เก่าที่ค้างในแคช (ไอคอนใหม่จะว่างเปล่า)
        ver = hashlib.md5(open(out_path, 'rb').read()).hexdigest()[:8]
        head.append("@font-face{font-family:'Font Awesome 6 Free';font-style:normal;font-weight:%d;font-display:block;src:url(\"../assets/fonts/%s.woff2?v=%s\") format(\"woff2\")}" % (weight, name, ver))
    head.append('.fas,.fa-solid{font-weight:900}.far,.fa-regular{font-weight:400}')
    banner = '/* Font Awesome Free 6.5.0 (ตัดเหลือเฉพาะไอคอนที่ใช้) by @fontawesome - https://fontawesome.com\n * License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License)\n * สร้างโดย tools/build-icons.py ห้ามแก้ไฟล์นี้ด้วยมือ */\n'
    os.makedirs(os.path.join(ROOT, 'css'), exist_ok=True)
    open(os.path.join(ROOT, 'css', 'icons.css'), 'w', encoding='utf-8').write(banner + '\n'.join(head + out) + '\n')
    print('ไอคอนที่ใช้:', len(kept), '| glyph:', len(codes))

if __name__ == '__main__':
    main()
