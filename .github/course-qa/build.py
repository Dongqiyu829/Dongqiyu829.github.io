"""Rebuild the public course reader. Only marked, visible, cited passages are eligible."""
import argparse
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / '.github' / 'knowledge'))
from math_text import MARK, Tree, Node, section_text, walk
from public_source_scope import no_links

LEARN = ROOT / 'learn'
OUT = LEARN / 'ask' / 'passages.json'


def read(file):
    no_links(file)
    if LEARN not in file.resolve().parents or file.stat().st_nlink != 1:
        raise ValueError(f'Unexpected source {file}')
    return file.read_text('utf-8')


def parse(file):
    tree = Tree()
    tree.feed(read(file))
    tree.close()
    return tree.root


def sources(manifest):
    for lesson in manifest['lessons']:
        if lesson.get('published') is True:
            yield 'a' + lesson['id'].split('-')[-1][-2:], 'algorithms/' + lesson['path'], lesson['title']

    for card in walk(parse(LEARN / 'linear-algebra/index.html')):
        code = card.attrs.get('data-lesson-id') or card.attrs.get('data-optional-lesson')
        if not code:
            continue
        [path] = [n.attrs['href'] for n in walk(card) if n.tag == 'a' and n.attrs.get('href', '').startswith('lessons/')]
        [title] = [section_text(n) for n in walk(card) if n.tag == 'h3']
        yield 'l' + code.split('-')[-1], 'linear-algebra/' + path, title.partition('·')[-1].strip()
    yield 'k', 'knot-theory/index.html', '局部系三叶结的二阶排除法'


def restricted(n):
    return (n.tag in ('nav', 'script', 'style', 'noscript', 'template', 'button', 'form',
                      'input', 'select', 'textarea', 'iframe', 'code-editor')
            or 'hidden' in n.attrs or n.attrs.get('aria-hidden') == 'true'
            or set(n.attrs.get('class', '').split()) & {'answer', 'feedback'}
            or re.search(r'display\s*:\s*none', n.attrs.get('style', '')))


def passages(node, parents=()):
    if 'data-ask' in node.attrs:
        anchor = node.attrs.get('id', '')
        topic = node.attrs['data-ask']
        text = section_text(node).replace(' ; ', '\n')
        if (not re.fullmatch(r'[a-z][a-z0-9-]*', anchor) or not topic
                or node.tag not in ('div', 'p', 'li') or not any(n.tag == 'main' for n in parents)
                or any(restricted(n) for n in (*parents, *walk(node)))
                or MARK in text or not 20 <= len(text) <= 520):
            raise ValueError(f'Check source {anchor!r}, {topic!r}: {text[:60]}')
        yield dict(id=anchor, topic=topic, text=text)
    for child in node.children:
        if isinstance(child, Node):
            yield from passages(child, (*parents, node))


def build():
    manifest = json.loads(read(LEARN / 'algorithms/assets/course-manifest.json'))
    if not re.fullmatch(r'[a-zA-Z0-9._-]+', manifest['release']):
        raise ValueError('Invalid release name')
    pages = []
    for key, path, title in sources(manifest):
        pattern = r'(algorithms|linear-algebra)/lessons/([0-9]{2,4}t?)-[a-z0-9-]+\.html'
        match = re.fullmatch(pattern, path)
        if match:
            expected = ('a' + match[2][-2:] if match[1] == 'algorithms' else 'l' + match[2])
            if key != expected:
                raise ValueError(path)
        elif (key, path) != ('k', 'knot-theory/index.html'):
            raise ValueError(path)
        tree = parse(LEARN / path)
        items = list(passages(tree))
        ids = [n.attrs.get('id') for n in walk(tree) if 'id' in n.attrs]
        # Link to the exercise without putting inputs or any student work into the index.
        exercise = [n for n in walk(tree) if 'data-practice' in n.attrs or
                    n.attrs.get('id') in ('practice', 'transfer', 'transfer-title') or
                    n.attrs.get('data-activity') == 'transfer' and 'id' not in n.attrs]
        practice = ''
        if exercise:
            first = exercise[0]
            practice = first.attrs.get('id') or next((child.attrs.get('id') for child in walk(first)
                                                       if child.tag == 'h2'), '')
            if not practice or practice not in ids:
                raise ValueError(f'Missing practice anchor in {path}')
        if (not items or len(ids) != len(set(ids)) or not title
                or any(p['id'] == key or p['path'] == path for p in pages)):
            raise ValueError(f'Missing passages, title or duplicate key or anchor in {path}')
        pages.append(dict(id=key, path=path, title=title, practice=practice, items=items))
    return dict(edition=manifest['release'], pages=pages)


def version_assets(edition, check):
    # Only the course module follows this release. Home's own assets have a separate version.
    home = ROOT / 'index.html'
    no_links(home)
    if home.stat().st_nlink != 1:
        raise ValueError('Unexpected home page')
    html = home.read_text('utf-8')
    # The relay/device client can be released separately from the calculators.
    transport = re.findall(r'src="assets/(?:site-device|guide-plus)\.js\?v=([\w.-]+)"', html)
    if len(transport) != 2 or len(set(transport)) != 1:
        sys.exit('Inconsistent home relay asset versions')
    updated, count = re.subn(r'(data-course-version=")[\w.-]+(")', lambda m: m[1] + edition + m[2], html)
    if count != 1:
        sys.exit('Missing or duplicate course version on the home guide')
    if updated != html:
        if check:
            sys.exit('Stale course version on the home guide')
        home.write_bytes(updated.encode())

    # Algorithms already has prepare-site.cjs. Use the same manifest for the other readers.
    folders = ('linear-algebra', 'linear-algebra/lessons', 'linear-algebra/reference',
               'knot-theory', 'ask')
    asset = re.compile(r'((?:src|href)="(?:\.\./){0,2}(?:assets/)?[\w.-]+\.(?:js|css|json))(?:\?v=[\w.-]+)?(?=(?:&amp;ui=[\w.-]+)?")')
    guide = ROOT / 'assets' / 'guide-data.json'
    no_links(guide)
    if guide.stat().st_nlink != 1:
        raise ValueError('Unexpected guide source')
    ui_version = json.loads(guide.read_text('utf-8'))['edition']
    if not re.fullmatch(r'[a-zA-Z0-9._-]+', ui_version):
        raise ValueError('Invalid guide release')
    for folder in folders:
        for file in (LEARN / folder).glob('*.html'):
            html = read(file)
            updated = asset.sub(lambda m: m[1] + '?v=' + edition, html)
            if file.parent.name == 'ask':
                # Track the corresponding shared client, independent of the text index.
                def release(m):
                    version = transport[0] if m[1] in ('site-device.js', 'guide-plus.js') else ui_version
                    return m[1] + m[2] + version
                updated = re.sub(r'([\w.-]+)(\?v=[\w.-]+&amp;ui=)[\w.-]+', release, updated)
            if updated != html:
                if check:
                    sys.exit(f'Stale asset version in {file.name}')
                file.write_bytes(updated.encode())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='fail if the checked-in public reader is stale')
    args = parser.parse_args()
    data = build()
    version_assets(data['edition'], args.check)
    encoded = json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'
    if args.check:
        if read(OUT) != encoded:
            sys.exit('Outdated passages. Run python .github/course-qa/build.py and review the changes.')
    else:
        OUT.parent.mkdir(exist_ok=True)
        no_links(OUT)
        if OUT.exists():
            read(OUT)
        OUT.write_bytes(encoded.encode('utf-8'))
    print(data['edition'], len(data['pages']), 'courses/lessons,',
          sum(len(p['items']) for p in data['pages']), 'passages,', len(encoded.encode('utf-8')), 'bytes')
