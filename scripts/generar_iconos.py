"""Genera los íconos de Android a partir de icono-negro.png (raíz del repo) en resources/android/res/.
Uso: python3 scripts/generar_iconos.py   (requiere Pillow). android-setup.sh copia el resultado a android/.
- ic_launcher / ic_launcher_round: íconos clásicos (Android 7 y anteriores).
- ic_launcher_foreground + fondo #0B1119: ícono adaptativo (Android 8+); la imagen ocupa el 72 % del lienzo
  para quedar dentro de la zona segura de la máscara (círculo, gota, etc.)."""
import os
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SRC = Image.open(os.path.join(RAIZ, 'icono-negro.png')).convert('RGBA')
FONDO = (11, 17, 25, 255)
OUT = os.path.join(RAIZ, 'resources', 'android', 'res')
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

def guardar(img, carpeta, nombre):
    d = os.path.join(OUT, carpeta); os.makedirs(d, exist_ok=True)
    img.save(os.path.join(d, nombre))

for dens, f in DENS.items():
    n = round(48 * f)
    guardar(SRC.resize((n, n), Image.LANCZOS), f'mipmap-{dens}', 'ic_launcher.png')
    # redondo: círculo del color de fondo con la imagen al 88 %
    r = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(r).ellipse((0, 0, n - 1, n - 1), fill=FONDO)
    k = round(n * 0.88); r.alpha_composite(SRC.resize((k, k), Image.LANCZOS), ((n - k) // 2, (n - k) // 2))
    guardar(r, f'mipmap-{dens}', 'ic_launcher_round.png')
    # adaptativo: lienzo de 108 dp, imagen al 72 %
    c = round(108 * f); k = round(c * 0.72)
    fg = Image.new('RGBA', (c, c), (0, 0, 0, 0))
    fg.alpha_composite(SRC.resize((k, k), Image.LANCZOS), ((c - k) // 2, (c - k) // 2))
    guardar(fg, f'mipmap-{dens}', 'ic_launcher_foreground.png')

os.makedirs(os.path.join(OUT, 'values'), exist_ok=True)
open(os.path.join(OUT, 'values', 'ic_launcher_background.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B1119</color>\n</resources>\n')
print('Íconos generados en', OUT)
