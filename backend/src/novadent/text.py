"""Search normalization, the same as the frontend's `core/text/normalize.ts`."""

import re
import unicodedata

# Harakat, tanwin, shadda, sukun, superscript alef, Quranic marks and tatweel.
_TASHKEEL = re.compile("[ؐ-ًؚ-ٰٟۖ-ۭـ]")
_LATIN_MARKS = re.compile("[̀-ͯ]")
_LETTERS = str.maketrans(
    {
        "آ": "ا",  # alef forms -> alef
        "أ": "ا",
        "إ": "ا",
        "ٱ": "ا",
        "ة": "ه",  # ta marbuta -> ha
        "ى": "ي",  # alef maqsura -> ya
        "ؤ": "و",  # waw with hamza -> waw
        "ئ": "ي",  # ya with hamza -> ya
    }
)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFD", text)
    text = _TASHKEEL.sub("", _LATIN_MARKS.sub("", text)).translate(_LETTERS)
    return " ".join(text.lower().split())
