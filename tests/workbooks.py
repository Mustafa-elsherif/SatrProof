"""Independent XLSX writer with an in-memory workbook and no merchant data."""
import json
import subprocess
from io import BytesIO
from zipfile import ZipFile
import warnings
from openpyxl import Workbook


def report(modern=True, reserve=False, variant=""):
    parameters = json.dumps(dict(modern=modern, reserve=reserve))
    code = "import {example} from './web/example.mjs';console.log(JSON.stringify(example(" + parameters + ")))"
    grid = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code]))
    book = Workbook()
    page = book.active
    page.title = "SR"
    page["B3"] = "Test report"
    for n, row in enumerate(grid, 11):
        for col, value in enumerate(row, 2):
            if value:
                page.cell(n, col, value)
    if variant == "formula":
        page["B12"] = "=1+1"
    if variant == "extra":
        book.create_sheet("Other")
    data = BytesIO()
    book.save(data)
    if variant in ("duplicate", "macro"):
        with warnings.catch_warnings(), ZipFile(data, "a") as zipped:
            warnings.simplefilter("ignore", UserWarning)
            name = "xl/workbook.xml" if variant == "duplicate" else "xl/vbaProject.bin"
            zipped.writestr(name, b"discard")
    return data.getvalue()
