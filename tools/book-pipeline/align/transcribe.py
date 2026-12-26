"""Stage 3 (build) — Unit 5b: word timings for one LibriVox recording, with stable-ts.

Runs only in GitHub Actions (book-narration workflow), never in the website. stable-ts is the one
new tool Paras approved on Dec 26, 2026. Output: a JSON list of {"w", "s", "e", "p"} words that
tools/book-pipeline/lib/narration.mjs matches to the book's pages.

Usage: python transcribe.py --audio chapter.mp3 --out words-01.json [--model base.en]
"""
import argparse
import json


def words_from_result(result):
    """stable-ts WhisperResult -> [{"w": word, "s": start, "e": end, "p": probability}]."""
    out = []
    for w in result.all_words():
        out.append({
            "w": w.word,
            "s": round(float(w.start), 2),
            "e": round(float(w.end), 2),
            "p": round(float(getattr(w, "probability", 0.0) or 0.0), 3),
        })
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--audio", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--model", default="base.en")
    args = ap.parse_args(argv)

    import stable_whisper  # imported here so the unit test needs no model

    model = stable_whisper.load_model(args.model, device="cpu")
    result = model.transcribe(args.audio, language="en", verbose=None)
    words = words_from_result(result)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False)
    print(f"{args.out}: {len(words)} words, model {args.model}")


if __name__ == "__main__":
    main()
