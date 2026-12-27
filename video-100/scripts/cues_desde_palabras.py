#!/usr/bin/env python3
"""Convierte los tiempos por palabra de una narración en subtítulos para la escena.

Entrada: un JSON con una lista de palabras [{"text": "...", "start": s, "end": s}, ...]
(el formato que devuelve ElevenLabs en "words"). Las etiquetas como [whispering] se ignoran.
Salida (stdout): JSON {"duration": D, "cues": [{"start","end","text"}, ...],
                       "sentences": [{"start","end","text"}, ...]}
- cues: grupos de hasta 4 palabras, cortando en signos de puntuación (para drawCaptions).
- sentences: una entrada por frase, útil para fijar los cortes de escena.
Uso: python3 cues_desde_palabras.py palabras.json [--max 4] [--cola 1.3]
"""
import json, re, sys

args = sys.argv[1:]
if not args:
    sys.exit(__doc__)
path = args[0]
maxw = int(args[args.index("--max") + 1]) if "--max" in args else 4
tail = float(args[args.index("--cola") + 1]) if "--cola" in args else 1.3

data = json.load(open(path, encoding="utf-8"))
if isinstance(data, dict):
    data = data.get("words", data.get("palabras", []))
words = [w for w in data if w.get("type", "word") == "word" and not re.fullmatch(r"\[.*\]", w["text"])]

cues, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    punct = re.search(r"[.,;:?!…]$", w["text"])
    if len(cur) >= maxw or (punct and len(cur) >= 2) or i == len(words) - 1:
        cues.append({"start": round(cur[0]["start"], 3), "end": round(cur[-1]["end"] + .15, 3),
                     "text": " ".join(x["text"] for x in cur)})
        cur = []
for a, b in zip(cues, cues[1:]):
    a["end"] = min(a["end"], b["start"])

sentences, cur = [], []
for w in words:
    cur.append(w)
    if re.search(r"[.?!…]$", w["text"]):
        sentences.append({"start": cur[0]["start"], "end": cur[-1]["end"], "text": " ".join(x["text"] for x in cur)})
        cur = []
if cur:
    sentences.append({"start": cur[0]["start"], "end": cur[-1]["end"], "text": " ".join(x["text"] for x in cur)})

duration = round((words[-1]["end"] if words else 0) + tail, 2)
print(json.dumps({"duration": duration, "cues": cues, "sentences": sentences}, ensure_ascii=False, indent=1))
