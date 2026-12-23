"""Package the signed Office runtime, its PDF engine and the headless browser."""

import hashlib
from pathlib import Path
import subprocess
import tarfile
import tempfile

from download import download


CHROME = "https://storage.googleapis.com/chrome-for-testing-public/149.0.7827.55/mac-arm64/chrome-headless-shell-mac-arm64.zip"
CHROME_SHA256 = "302f82603be06683947594ecd60f849e362a8fe3dd82a89bd4408477c97e75a6"
OFFICE = "https://download.documentfoundation.org/libreoffice/stable/26.8.3/mac/aarch64/LibreOffice_26.8.3_MacOS_aarch64.dmg"
OFFICE_SHA256 = "66524a2350123ab7dfd48c76be86f3e8e371fb2e2acb606cd0e734e9aa455454"
PDF_LIBS = ("libpdfiumlo.dylib", "liblcms2.2.dylib", "libicuuc.dylib.78", "libicudata.dylib.78")


def split_office(app, stage):
    # Keep the original layout so @loader_path works and the two archives
    # together restore the signed application without duplicating PDFium.
    pdf = {app / "Contents/Frameworks" / name for name in PDF_LIBS}
    with tarfile.open(stage / "pdf.tar.gz", "w:gz", compresslevel=2) as archive:
        for library in sorted(pdf):
            archive.add(library, arcname=library.relative_to(app.parent))
    with tarfile.open(stage / "office.tar.gz", "w:gz", compresslevel=2) as archive:
        for path in sorted(app.rglob("*")):
            if path not in pdf:
                archive.add(path, arcname=path.relative_to(app.parent), recursive=False)


def office_archives(cache):
    key = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()[:16]
    prefix = cache / ("documents-" + key)
    if prefix.is_dir():
        return prefix

    with tempfile.TemporaryDirectory(dir=cache) as directory:
        work = Path(directory)
        stage = work / "archives"
        volume = work / "volume"
        stage.mkdir()
        volume.mkdir()
        installer = download(work, OFFICE, OFFICE_SHA256)
        subprocess.run(["hdiutil", "attach", "-readonly", "-nobrowse", "-noautoopen",
                        "-mountpoint", volume, installer], check=True)
        try:
            app = volume / "LibreOffice.app"
            subprocess.run(["codesign", "--verify", "--strict", "--deep", app], check=True)
            split_office(app, stage)
        finally:
            subprocess.run(["hdiutil", "detach", volume], check=True)
        try:
            stage.rename(prefix)
        except OSError:
            if not prefix.is_dir():
                raise
    return prefix


def document_flags(cache):
    browser = download(cache / CHROME_SHA256[:16], CHROME, CHROME_SHA256)
    office = office_archives(cache)
    flags = ["-Wl,-segprot,__DOCUMENTS,r--,r--"]
    for name, path in (("__pdf", office / "pdf.tar.gz"), ("__office", office / "office.tar.gz"),
                       ("__chromium", browser)):
        flags += [f"-Wl,-sectcreate,__DOCUMENTS,{name}", "-Xlinker", path]
    return flags
