import unittest

from math_text import MARK, Tree, render


class MatrixText(unittest.TestCase):
    def matrix(self, attrs="", size=6):
        parser = Tree()
        cells = "".join(f"<span>{n}</span>" for n in range(1, size+1))
        parser.feed(f'<span class="matrix" {attrs}>{cells}</span>')
        parser.close()
        return render(parser.root)

    def test_column_count_follows_course_css(self):
        self.assertEqual(self.matrix(), "[[1, 2]; [3, 4]; [5, 6]]")
        self.assertEqual(self.matrix('data-columns="3"'), "[[1, 2, 3]; [4, 5, 6]]")

    def test_unsupported_or_conflicting_layout_is_not_guessed(self):
        for attrs in ('data-columns="1"', 'data-columns="3" style="display:block"'):
            with self.subTest(attrs=attrs):
                self.assertEqual(self.matrix(attrs), MARK)
        self.assertEqual(self.matrix('data-columns="3"', 5), MARK)
