"""Single-document markup callbacks for Decky builds missing html.parser."""
try:
    from html.parser import HTMLParser
except ImportError:
    from html import unescape
    import re

    _name = re.compile(r"[\w:.-]+")
    _attribute = re.compile(r"""([^\s=/>]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?""")

    class HTMLParser:
        # Only the callbacks used by the theme readers. They supply a complete
        # document, enforce their own tree limits and decide how to treat errors.
        def __init__(self, *, convert_charrefs=True):
            self.decode = unescape if convert_charrefs else lambda s: s

        def close(self):
            pass

        def handle_decl(self, decl):
            pass

        def handle_startendtag(self, tag, attrs):
            self.handle_starttag(tag, attrs)
            self.handle_endtag(tag)

        def feed(self, text):
            pos = 0
            while pos < len(text):
                start = text.find("<", pos)
                if start < 0:
                    self.handle_data(self.decode(text[pos:]))
                    return
                if pos < start:
                    self.handle_data(self.decode(text[pos:start]))
                if text.startswith("<!--", start):
                    end = text.find("-->", start + 4)
                    if end < 0:
                        raise ValueError("Unclosed comment")
                    pos = end + 3
                    continue
                closing = text.startswith("</", start)
                match = _name.match(text, start + 1 + int(closing))
                if not match and not text.startswith(("<?", "<!"), start):
                    self.handle_data("<")
                    pos = start + 1
                    continue
                end = start + 1
                while end < len(text) and text[end] != ">":
                    if text[end] in "\"'":
                        end = text.find(text[end], end + 1)
                        if end < 0:
                            raise ValueError("Unclosed attribute")
                    end += 1
                if end == len(text):
                    raise ValueError("Unclosed tag")
                pos = end + 1
                if not match:
                    if text[start + 1] == "!":
                        self.handle_decl(text[start + 2:end])
                    continue
                tag = match.group().lower()
                if closing:
                    self.handle_endtag(tag)
                    continue
                raw = text[match.end():end].rstrip()
                empty = raw.endswith("/")
                attrs = []
                for attr in _attribute.finditer(raw[:-1] if empty else raw):
                    name, *values = attr.groups()
                    value = next((self.decode(v) for v in values if v is not None), None)
                    attrs.append((name.lower(), value))
                (self.handle_startendtag if empty else self.handle_starttag)(tag, attrs)
