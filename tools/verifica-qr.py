# -*- coding: utf-8 -*-
"""verifica-qr.py — controlla il codificatore QR del TMS (src/app/15d-qr.js) contro la libreria Python qrcode.
Per alcuni testi (versioni da 1 a 6) e per tutte le 8 maschere scrive le matrici di riferimento in
tests/qr-riferimento.json: tests/test-app.js le confronta col codificatore della pagina.
Uso: python tools/verifica-qr.py        (richiede: pip install qrcode)"""
import json, os, qrcode
from qrcode.util import QRData, MODE_ALPHA_NUM
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TESTI = ['TMS:K7QM', 'TMS:K7QM-3XRP-A9TB-4WZC-HN5D', 'TMS:K7QM-3XRP-A9TB-4WZC-HN5D-ABCD-EFGH-1234',
         # 06/12/2026: col nome dell'hub del personal (versioni 4, 5 e 6, a più blocchi)
         'TMS:STUDIO-PERSONAL-TRAINER-AREZZO-CENTRO/K7QM-3XRP-A9TB-4WZC-HN5D',
         'TMS:TMS-HUB.STUDIO-PERSONAL-TRAINER-AREZZO-CENTRO-STORICO.WORKERS.DEV/K7QM-3XRP-A9TB-4WZC-HN5D',
         'TMS:HUB.STUDIO-PERSONAL-TRAINER-AREZZO-CENTRO-STORICO-E-PROVINCIA-DI-AREZZO.PALESTRA-ESEMPIO-TOSCANA-ITALIA.IT/K7QM-3XRP-A9TB-4WZC-HN5D']
out = {}
for testo in TESTI:
    for m in range(8):
        qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=0, mask_pattern=m)
        qr.add_data(QRData(testo, mode=MODE_ALPHA_NUM)); qr.make(fit=True)
        out[testo + '|' + str(m)] = {'versione': qr.version, 'righe': [''.join('1' if x else '0' for x in r) for r in qr.get_matrix()]}
with open(os.path.join(ROOT, 'tests', 'qr-riferimento.json'), 'w', encoding='utf-8') as f:
    json.dump(out, f, indent=0)
print('scritte', len(out), 'matrici di riferimento in tests/qr-riferimento.json')
