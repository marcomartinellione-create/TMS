"""Coppe delle leghe e manubri della serie di costanza (G34): dai disegni di Gemini alle immagini dell'app.

Marco, 03/12/2026: le coppe e i manubri rifatti con Nano Banana (Gemini), su fondo bianco, 1024 px.
Gli originali stanno in Doc/grafica-leghe/gemini/ (fuori da git): coppa-0-legno.jpeg ... coppa-8-olimpico.jpeg e
manubrio-1.jpeg ... manubrio-6.jpeg. Questo script:
  1. toglie il fondo bianco: il fondo è il bianco che si raggiunge dal bordo, più i buchi bianchi puri dentro i manici;
     i bordi sfumati, i raggi e l'alone si portano in trasparenza «togliendo il bianco» (come color-to-alpha);
     i riflessi chiari dentro la coppa restano pieni perché il contorno scuro li chiude;
  2. porta tutte le coppe alla stessa misura: stessa altezza dall'orlo della coppa al fondo della base e stessa linea
     d'appoggio (i raggi dell'Olimpico stanno sopra l'orlo); i manubri alla stessa larghezza, centrati;
  3. scrive tools/leghe/immagini/coppa-0.webp ... coppa-8.webp e manubrio-1.webp ... manubrio-6.webp (in git), che
     tools/leghe/genera.js mette nell'app (src/dati/06-leghe.js e la pagina del telefono) come LEGHE_IMG;
  4. scrive in Doc/grafica-leghe/ i fogli di prova su fondo chiaro, scuro e magenta.
Uso: python -I tools/leghe/immagini.py [cartella degli originali]   (poi: npm run leghe)
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(os.path.dirname(QUI))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RADICE, 'Doc', 'grafica-leghe', 'gemini')
OUT = os.path.join(QUI, 'immagini')
PROVA = os.path.join(RADICE, 'Doc', 'grafica-leghe')
NOMI = ['legno', 'bronzo', 'argento', 'oro', 'platino', 'diamante', 'campione', 'titano', 'olimpico']
LATO_COPPA = 512      # px: nella festa della nuova lega la coppa è 190 px, a 2,5-3 punti per px (Marco, 03/12/2026)
LATO_MANUBRIO = 384   # px: nella festa della nuova tappa il manubrio è 180 px


def ricostruisci(semi, maschera):
    """i pixel di «maschera» raggiungibili dai «semi» passando solo per la maschera (4 vicini)."""
    r = semi & maschera
    while True:
        n = r.copy()
        n[1:, :] |= r[:-1, :]
        n[:-1, :] |= r[1:, :]
        n[:, 1:] |= r[:, :-1]
        n[:, :-1] |= r[:, 1:]
        n &= maschera
        if (n == r).all():
            return r
        r = n


def componenti(maschera):
    """componenti connesse (4 vicini) di una maschera piccola: elenco di array di indici (y, x)."""
    vis = np.zeros_like(maschera)
    h, w = maschera.shape
    out = []
    for y0, x0 in zip(*np.nonzero(maschera)):
        if vis[y0, x0]:
            continue
        q = deque([(y0, x0)])
        vis[y0, x0] = True
        pts = []
        while q:
            y, x = q.popleft()
            pts.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < w and maschera[yy, xx] and not vis[yy, xx]:
                    vis[yy, xx] = True
                    q.append((yy, xx))
        out.append(np.array(pts))
    return out


def scontorna(percorso):
    rgb = np.asarray(Image.open(percorso).convert('RGB')).astype(np.float64)
    d = 255.0 - rgb.min(axis=2)                 # quanto il pixel si stacca dal bianco (0 = bianco)
    bianco = d <= 10
    bordo = np.zeros_like(bianco)
    bordo[0, :] = bordo[-1, :] = bordo[:, 0] = bordo[:, -1] = True
    fuori = ricostruisci(bordo, bianco)
    # buchi bianchi chiusi: dentro i manici (bianco puro, larghi) sono fondo; i riflessi (tinti o piccoli) no
    for c in componenti(bianco & ~fuori):
        v = d[c[:, 0], c[:, 1]]
        if len(c) >= 150 and v.mean() <= 4:
            fuori[c[:, 0], c[:, 1]] = True
    # la parte morbida: i pixel chiari che si raggiungono dal fondo (bordi sfumati, alone, raggi tenui)
    morbido = ricostruisci(fuori, d < 80)
    a = np.ones(d.shape)
    am = np.clip(d / 255.0, 0, 1)
    a[morbido] = am[morbido]
    a[(d <= 3) | (a < 0.06)] = 0                 # rumore del JPEG sul fondo e ultime tracce dell'alone
    col = rgb.copy()
    m = morbido & (a > 0)
    col[m] = 255.0 - (255.0 - rgb[m]) / a[m][:, None]
    col = np.clip(col, 0, 255)
    return np.dstack([col, a * 255.0]).astype(np.uint8)


def riquadro(alfa, soglia):
    ys, xs = np.nonzero(alfa > soglia)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def orlo(alfa, box):
    """la prima riga dall'alto con un tratto PIENO e continuo largo almeno un quarto del disegno: l'orlo della coppa.
    Si guarda il tratto continuo più lungo, non da dove a dove arriva la riga: i raggi dell'Olimpico sono tanti trattini
    sparsi e non devono contare (Marco, 03/12: «il trofeo è più piccolo dato che l'immagine ha sopra delle linee»)."""
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        r = np.concatenate([[0], (alfa[y, x0:x1] > 128).astype(np.int8), [0]])
        su, giu = np.nonzero(np.diff(r) == 1)[0], np.nonzero(np.diff(r) == -1)[0]
        if len(su) and (giu - su).max() > (x1 - x0) / 4:
            return y
    return y0


def metti(img, scala, cx, base_y, lato, giu, nome):
    """img RGBA, scala, (cx, base_y) = punto d'appoggio nell'originale, che va a (lato/2, giu*lato) nel quadrato."""
    w, h = img.size
    nw, nh = max(1, round(w * scala)), max(1, round(h * scala))
    # si rimpicciolisce col colore premoltiplicato, così i bordi non prendono il bianco del fondo
    p = img.convert('RGBa').resize((nw, nh), Image.LANCZOS).convert('RGBA')
    tela = Image.new('RGBA', (lato, lato), (0, 0, 0, 0))
    ox, oy = round(lato / 2 - cx * scala), round(giu * lato - base_y * scala)
    tela.paste(p, (ox, oy), p)
    b = tela.getbbox()
    pb = p.getbbox()
    fuori = pb is None or ox + pb[0] < 0 or oy + pb[1] < 0 or ox + pb[2] > lato or oy + pb[3] > lato
    print('  %-12s scala %.3f  riquadro %s%s' % (nome, scala, b, '  ATTENZIONE: esce dal quadrato' if fuori else ''))
    return tela


def foglio(voci, lato, file, fondi=((253, 250, 245), (32, 28, 23), (255, 0, 255))):
    col = len(voci)
    tela = Image.new('RGBA', (col * (lato + 16) + 16, len(fondi) * (lato + 16) + 16), (255, 255, 255, 255))
    for r, f in enumerate(fondi):
        fascia = Image.new('RGBA', (tela.width, lato + 16), f + (255,))
        tela.alpha_composite(fascia, (0, 8 + r * (lato + 16)))
        for k, v in enumerate(voci):
            tela.alpha_composite(v, (16 + k * (lato + 16), 16 + r * (lato + 16)))
    tela.convert('RGB').save(file)


def main():
    os.makedirs(OUT, exist_ok=True)
    # coppe
    coppe = []
    for i, n in enumerate(NOMI):
        im = scontorna(os.path.join(SRC, 'coppa-%d-%s.jpeg' % (i, n)))
        al = im[:, :, 3]
        box = riquadro(al, 128)
        top = orlo(al, box)
        x0, y0, x1, y1 = box
        fondo = al[y1 - max(3, (y1 - y0) // 30):y1, x0:x1] > 128
        xs = np.nonzero(fondo.any(axis=0))[0]
        cx = x0 + (xs.min() + xs.max() + 1) / 2
        print('  %-12s orlo a %d, base a %d (altezza %d px in origine)' % (n, top, y1, y1 - top))
        coppe.append((n, Image.fromarray(im, 'RGBA'), cx, y1, y1 - top, riquadro(al, 8)))
    # una sola misura per tutte: l'altezza orlo-base più grande che fa stare ogni coppa (anche raggi e alloro) nel quadrato
    giu = 0.965
    alt = min(min((giu * LATO_COPPA - 3) / ((c[3] - c[5][1]) / c[4]),
                  LATO_COPPA * 0.98 / 2 / (max(c[2] - c[5][0], c[5][2] - c[2]) / c[4])) for c in coppe)
    print('coppe: altezza orlo-base %.1f px su %d' % (alt, LATO_COPPA))
    finite = []
    for i, (n, img, cx, by, hh, _) in enumerate(coppe):
        t = metti(img, alt / hh, cx, by, LATO_COPPA, giu, n)
        t.save(os.path.join(OUT, 'coppa-%d.webp' % i), 'WEBP', quality=90, method=6)
        finite.append(t)
    foglio(finite, LATO_COPPA, os.path.join(PROVA, 'prova-coppe.png'))
    # manubri: stessa larghezza del corpo (pixel pieni), centrati; l'alone del sesto deve starci
    man = []
    for k in range(1, 7):
        im = scontorna(os.path.join(SRC, 'manubrio-%d.jpeg' % k))
        al = im[:, :, 3]
        x0, y0, x1, y1 = riquadro(al, 230)
        man.append((k, Image.fromarray(im, 'RGBA'), (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, riquadro(al, 6)))
    larg = min(min(LATO_MANUBRIO * 0.90, LATO_MANUBRIO / 2 / (max(m[2] - m[5][0], m[5][2] - m[2], m[3] - m[5][1], m[5][3] - m[3]) / m[4]))
               for m in man)
    print('manubri: larghezza %.1f px su %d' % (larg, LATO_MANUBRIO))
    finiti = []
    for k, img, cx, cy, ww, _ in man:
        t = metti(img, larg / ww, cx, cy, LATO_MANUBRIO, 0.5, 'manubrio-%d' % k)
        t.save(os.path.join(OUT, 'manubrio-%d.webp' % k), 'WEBP', quality=90, method=6)
        finiti.append(t)
    foglio(finiti, LATO_MANUBRIO, os.path.join(PROVA, 'prova-manubri.png'))
    tot = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print('ok: %d immagini in %s (%.0f KB)' % (len(os.listdir(OUT)), OUT, tot / 1024))


if __name__ == '__main__':
    main()
