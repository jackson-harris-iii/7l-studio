"""Dependency-free checks for portfolio document integrity."""
from html.parser import HTMLParser
from pathlib import Path

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.anchors = []
        self.errors = []
        self.links = []
    def handle_starttag(self, tag, items):
        attrs = dict(items)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'a':
            href = attrs.get('href', '')
            self.links.append(href)
            if href.startswith('#'):
                self.anchors.append(href[1:])
            if attrs.get('target') == '_blank' and 'noopener' not in attrs.get('rel', '').split():
                self.errors.append('New-tab link missing noopener')
        if tag == 'img' and 'alt' not in attrs:
            self.errors.append('Image missing alternative text')

page = Page()
page.feed(Path(__file__).with_name('index.html').read_text())
assert len(page.ids) == len(set(page.ids)), 'Duplicate element IDs'
assert set(page.anchors) <= set(page.ids), 'Broken local navigation'
assert not page.errors, page.errors
assert page.ids.index('featured') < page.ids.index('work'), 'Featured projects should precede the gallery'
assert '/#work' in page.links, 'Direct link to the full gallery is missing'
assert any(href.startswith('mailto:hello@7lstudio.com?') for href in page.links), 'Direct inquiry email is missing'
print('PASS: unique IDs, navigation targets, image alt attributes, external-link isolation, featured projects, inquiry email')
