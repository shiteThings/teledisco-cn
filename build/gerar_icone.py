# Gera assets/icon.png (512) e assets/icon.ico (16-256) do TeleDisco CN (versão não oficial).
# Variante do ícone original do Xerife TeleDisco (HD neon com infinito), com outras cores (âmbar/coral
# em vez de ciano/verde) e um selo "文" no lugar do avião de papel, para não ser confundido com o original.
# Uso: python build/gerar_icone.py [pasta_de_saída]   (precisa do Pillow e de uma fonte chinesa do Windows)
import math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

S = 1024
AQUI = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, '..', 'assets')
os.makedirs(OUT, exist_ok=True)

FONTES = [r'C:\Windows\Fonts\msyhbd.ttc', r'C:\Windows\Fonts\simhei.ttf', r'C:\Windows\Fonts\Dengb.ttf']
FONTE = next((f for f in FONTES if os.path.exists(f)), None)
if not FONTE:
    sys.exit('Nenhuma fonte chinesa encontrada (Microsoft YaHei, SimHei ou DengXian).')

def grad(w, h, c1, c2):
    g = Image.new('RGBA', (w, h))
    px = g.load()
    for y in range(h):
        for x in range(w):
            t = (x / w * 0.6 + y / h * 0.4)
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)) + (255,)
    return g

AMBAR, CORAL = (255, 184, 77), (255, 94, 120)
FUNDO = (9, 16, 28)
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))

# fundo: quadrado arredondado escuro
base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
ImageDraw.Draw(base).rounded_rectangle((40, 40, S - 40, S - 40), 210, fill=FUNDO + (255,), outline=(52, 40, 46, 255), width=10)
img.alpha_composite(base)

# corpo do HD (máscara) com gradiente neon
mask = Image.new('L', (S, S), 0)
d = ImageDraw.Draw(mask)
d.rounded_rectangle((170, 330, S - 170, 760), 90, fill=255)
d.rounded_rectangle((200, 360, S - 200, 730), 70, fill=0)  # vazado: só contorno grosso
corpo = grad(S, S, AMBAR, CORAL)
brilho = Image.new('RGBA', (S, S), (0, 0, 0, 0))
brilho.paste(corpo, (0, 0), mask)
img.alpha_composite(brilho.filter(ImageFilter.GaussianBlur(28)))
img.alpha_composite(brilho)

# símbolo de infinito (lemniscata) dentro do HD
inf = Image.new('L', (S, S), 0)
di = ImageDraw.Draw(inf)
cx, cy, a = S / 2, 545, 215
for i in range(2881):
    t = i / 2880 * 2 * math.pi
    den = 1 + math.sin(t) ** 2
    px_, py_ = cx + a * math.cos(t) / den, cy + a * math.sin(t) * math.cos(t) / den * 1.25
    di.ellipse((px_ - 23, py_ - 23, px_ + 23, py_ + 23), fill=255)
inf_cor = Image.new('RGBA', (S, S), (0, 0, 0, 0))
inf_cor.paste(grad(S, S, CORAL, AMBAR), (0, 0), inf)
img.alpha_composite(inf_cor.filter(ImageFilter.GaussianBlur(18)))
img.alpha_composite(inf_cor)

# LEDs do HD
dl = ImageDraw.Draw(img)
for i, c in enumerate([AMBAR, CORAL]):
    x = S - 290 + i * 52
    dl.ellipse((x, 680, x + 26, 706), fill=c + (255,))

# selo redondo com "文" (interface em vários idiomas), com anel escuro para separar do HD
bx, by, r = 790, 255, 150
selo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
ds = ImageDraw.Draw(selo)
ds.ellipse((bx - r - 22, by - r - 22, bx + r + 22, by + r + 22), fill=FUNDO + (255,))
m = Image.new('L', (S, S), 0)
ImageDraw.Draw(m).ellipse((bx - r, by - r, bx + r, by + r), fill=255)
cor = Image.new('RGBA', (S, S), (0, 0, 0, 0))
cor.paste(grad(S, S, (255, 214, 140), AMBAR), (0, 0), m)
selo.alpha_composite(cor)
fonte = ImageFont.truetype(FONTE, 200)
ds.text((bx, by + 6), '文', font=fonte, fill=FUNDO + (255,), anchor='mm')
img.alpha_composite(selo)

png = img.resize((512, 512), Image.LANCZOS)
png.save(os.path.join(OUT, 'icon.png'))
img.save(os.path.join(OUT, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('ok:', os.path.abspath(OUT))
