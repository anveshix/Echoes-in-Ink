"""Stage 4 — Unit 5b test: the word list keeps text, rounded times and probability."""
import unittest

from transcribe import words_from_result


class W:
    def __init__(self, word, start, end, probability=None):
        self.word, self.start, self.end = word, start, end
        if probability is not None:
            self.probability = probability


class R:
    def __init__(self, words):
        self._w = words

    def all_words(self):
        return self._w


class WordsTest(unittest.TestCase):
    def test_words(self):
        out = words_from_result(R([W(" Alice", 1.234, 1.5, 0.98765), W(" was", 1.6, 1.81)]))
        self.assertEqual(out, [
            {"w": " Alice", "s": 1.23, "e": 1.5, "p": 0.988},
            {"w": " was", "s": 1.6, "e": 1.81, "p": 0.0},
        ])

    def test_empty(self):
        self.assertEqual(words_from_result(R([])), [])


if __name__ == "__main__":
    unittest.main()
