"""Build the offline launcher and a checked Derby Lab classroom archive.

Run from the local source checkout after staging the classroom files. Only the
two tracked project directories and the optional original demo are included.
"""
from argparse import ArgumentParser
from html.parser import HTMLParser
from pathlib import Path
from posixpath import dirname, join, normpath
import re
import subprocess
from urllib.parse import unquote, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile

repo = Path(__file__).resolve().parent.parent
root = repo.parent
archive_root = "Ryan.github.io"
example = root / "Demo-14-18.json"


def launcher():
    source = (repo / "derby-lab/start.html").read_text(encoding="utf-8")

    def rebase(match):
        link = match[2]
        if urlsplit(link).scheme or link.startswith(("#", "/", "?")):
            return match[0]
        link = normpath(join(archive_root, "derby-lab", link))
        return f'{match[1]}="{link}"'

    source = re.sub(r'\b(href|src)="([^"]+)"', rebase, source)
    demo = ('<p><a href="Demo-14-18.json" download>Demo-14-18.json</a> · '
            '<span data-zh="模擬記錄，沒有實車測量。">Sample simulation record with no '
            'physical measurements.</span></p>') if example.is_file() else ""
    return source.replace("<!-- offline-example -->", demo).encode("utf-8")


class Links(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.targets = set()

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if not value:
                continue
            if key == "id":
                if value in self.ids:
                    raise ValueError(f"Duplicate id {value} in {self.path}")
                self.ids.add(value)
            if key not in ("src", "href"):
                continue
            url = urlsplit(value)
            if url.scheme or url.netloc or not url.path:
                continue
            self.targets.add(normpath(join(dirname(self.path), unquote(url.path))))


def build():
    files = {"Start.html": launcher()}
    if example.is_file():
        files[example.name] = example.read_bytes()
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z", "--", "derby-lab", "experiment-review"], cwd=repo
    ).decode().split("\0")
    for name in filter(None, tracked):
        path = (repo / name).resolve()
        if repo not in path.parents or not path.is_file():
            raise ValueError(f"Missing or external source file {name}")
        files[join(archive_root, name)] = path.read_bytes()
    for name, data in files.items():
        if name.endswith(".html"):
            page = Links(name)
            page.feed(data.decode("utf-8"))
            missing = page.targets - files.keys()
            if missing:
                raise ValueError(f"Missing links from {name}: {sorted(missing)}")
    archive = root / "Derby-Lab-Round3.zip"
    draft = archive.with_suffix(".zip.tmp")
    with ZipFile(draft, "w", ZIP_DEFLATED, compresslevel=9) as bundle:
        for name, data in files.items():
            bundle.writestr(name, data)
    with ZipFile(draft) as bundle:
        if bundle.testzip() or set(bundle.namelist()) != files.keys():
            raise ValueError("Archive verification failed")
        for name, data in files.items():
            if bundle.read(name) != data:
                raise ValueError(f"Archive differs from source at {name}")
    draft.replace(archive)
    (root / "Start.html").write_bytes(files["Start.html"])
    print(f"{archive.name}: {len(files)} files checked, {archive.stat().st_size} bytes")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--launcher-only", action="store_true")
    if parser.parse_args().launcher_only:
        (root / "Start.html").write_bytes(launcher())
    else:
        build()
