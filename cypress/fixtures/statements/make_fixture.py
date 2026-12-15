#!/usr/bin/env python3
"""Build the synthetic SBI-style statements used by the import specs.

Standard library only:

    python3 cypress/fixtures/statements/make_fixture.py

Writes next to this file:

  sbi-sample.pdf            a made-up statement in the layout of an SBI
                            "Statement of Account"
  sbi-sample-locked.pdf     the same file protected with the password
                            "unlock-test" (PDF standard security, 40-bit RC4)
  sbi-sample-mismatch.pdf   the same file whose summary claims one more debit
                            than it has (to show the warning)
  sbi-sample.expected.json  what the importer should read from it

Every name, number and amount here is invented. Nothing comes from a real
statement.
"""

import hashlib
import json
import os
from dataclasses import dataclass, field

HERE = os.path.dirname(os.path.abspath(__file__))
PASSWORD = b"unlock-test"
HOLDER = "Mr. Test Holder Q"
BROUGHT_FORWARD = 1000.00

# Column positions (x) and line spacing, copied from the real layout.
COL_DATE = 27
COL_VALUE_DATE = 82
COL_DESCRIPTION = 138
COL_REF = 304
COL_DEBIT = 352
COL_CREDIT = 430
COL_EMPTY_CREDIT = 446
COL_BALANCE = 512
COL_ATM_WORDS = 182
FIRST_ROW_Y = 276
NEXT_PAGE_FIRST_ROW_Y = 776

# Indian digit grouping: the last three digits, then pairs.
GROUP_SIZE = 2

# ---- the made-up transactions -------------------------------------------
# lead: the type line above the date line; lines: the wrapped narration;
# inline: description printed on the date line itself.
BRANCH = ["0097735162098 AT 63718 SME", "TESTTOWN"]
PAGE_BREAK = "PAGEBREAK"
ROWS = [
    {
        "lead": "DEP TFR",
        "date": "04/12/2026",
        "credit": 45000.00,
        "lines": ["UPI/CR/611111111111/ACMEC", "ORP/ICIC/acme@icici/SALARY"]
        + BRANCH,
    },
    {
        "lead": "WDL TFR",
        "date": "05/12/2026",
        "debit": 3606.00,
        "lines": ["UPI/DR/622222222222/KREDITB", "EE/HDFC/kreditbee@hdfc/emi"]
        + BRANCH,
    },
    {
        "lead": "WDL TFR",
        "date": "05/12/2026",
        "debit": 16000.00,
        "lines": ["UPI/DR/633333333333/RAVIK", "UMAR/SBIN/ravi@sbi/rent"]
        + BRANCH,
    },
    {
        "lead": "DEP TFR",
        "date": "08/12/2026",
        "credit": 3493.00,
        "lines": ["UPI/CR/644444444444/DEEN", "AS/SBIN/deena@sbi/rent"]
        + BRANCH,
    },
    PAGE_BREAK,
    {
        "lead": "WDL TFR",
        "date": "09/12/2026",
        "debit": 2000.00,
        "lines": ["UPI/DR/688888888888/AMRIS", "HK/SBIN/amrish@sbi/trip"]
        + BRANCH,
    },
    {
        "lead": "ATM WDL ATM CASH",
        "date": "10/12/2026",
        "debit": 4000.00,
        "lines": ["601510008884 TESTTOWN", "TESTTOWNxyz"],
    },
    {
        "lead": "DEP TFR",
        "date": "11/12/2026",
        "credit": 100.00,
        "inline": "UPI/CR/655555555555/Mr",
        "lines": ["Sam/IOBA/sam@iob/Paym"] + BRANCH,
    },
    {
        "lead": "WDL TFR",
        "date": "12/12/2026",
        "debit": 120.00,
        "lines": ["UPI/DR/666666666666/Rapido/YESB/rapido@yes/ride"] + BRANCH,
    },
    {
        "lead": "WDL TFR",
        "date": "12/12/2026",
        "debit": 2880.00,
        "lines": ["UPI/DR/699999999999/TANGEDC", "O/IDIB/tangedco@i/TANG"]
        + BRANCH,
    },
    PAGE_BREAK,
    {
        "lead": "DEP TFR",
        "date": "13/12/2026",
        "credit": 150.00,
        "lines": ["UPI/CR/677777777777/TESTHOL", "DER/CNRB/test@cnrb/self"]
        + BRANCH,
    },
    {
        "lead": "WDL TFR",
        "date": "14/12/2026",
        "debit": 10000.00,
        "lines": ["UPI/DR/600000000001/ADITYA", "K/SBIN/aditya@sbi/money"]
        + BRANCH,
    },
    {
        "lead": None,
        "date": "14/12/2026",
        "debit": 49.20,
        "inline": "89051528 635988 28NOV26 01DEC26",
        "lines": [],
    },
]


def money(amount):
    """Format an amount the way the statement prints it (12,34,567.89)."""
    whole, frac = f"{amount:.2f}".split(".")
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while len(head) > GROUP_SIZE:
        groups.insert(0, head[-GROUP_SIZE:])
        head = head[:-GROUP_SIZE]
    if head:
        groups.insert(0, head)
    return (
        ",".join(groups + [tail]) + "." + frac if groups else f"{tail}.{frac}"
    )


def escape(text):
    """Escape a string for a PDF text-showing operator."""
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


class Page:
    """One page of positioned text."""

    def __init__(self):
        self.ops = []

    def text(self, x, y, value):
        """Place `value` with its baseline at (x, y)."""
        self.ops.append(f"BT /F1 8 Tf {x} {y} Td ({escape(value)}) Tj ET")

    def stream(self):
        """The page's content stream."""
        return "\n".join(self.ops).encode("latin-1")


@dataclass
class Totals:
    """What the statement summary at the end has to add up to."""

    balance: float = BROUGHT_FORWARD
    debits: int = 0
    credits_count: int = 0
    total_debits: float = 0.0
    total_credits: float = 0.0
    expected: list = field(default_factory=list)


def draw_header(page):
    """The top of the first page, shaped like the real one."""
    lines = [
        (816, 524, "Welcome:"),
        (804, 256, "As on 15-12-2026"),
        (800, 469, HOLDER),
        (776, 219, "STATEMENT OF ACCOUNT"),
        (740, 343, "State Bank of India"),
        (720, 344, "Testtown"),
        (628, 68, "Date of Statement"),
        (348, 203, "Statement From"),
    ]
    for y, x, value in lines:
        page.text(x, y, value)
    page.text(285, 348, ": 01-12-2026 to 15-12-2026")


def draw_footer(page, page_no):
    """The page number printed at the bottom."""
    page.text(269, 84, "Page no.")
    page.text(313, 84, str(page_no))


def draw_row(page, y, row, totals):
    """Draw one transaction at `y`; return the y for the next one."""
    lead = row["lead"]
    if lead:
        if lead.startswith("ATM WDL"):
            page.text(COL_DESCRIPTION, y, "ATM WDL")
            page.text(COL_ATM_WORDS, y, "ATM CASH")
        else:
            page.text(COL_DESCRIPTION, y, lead)
        y -= 8

    debit = row.get("debit")
    credit = row.get("credit")
    totals.balance = round(totals.balance - (debit or 0) + (credit or 0), 2)
    page.text(COL_DATE, y, row["date"])
    page.text(COL_VALUE_DATE, y, row["date"])
    if row.get("inline"):
        page.text(COL_DESCRIPTION, y, row["inline"])
    page.text(COL_REF, y, "-")
    page.text(COL_DEBIT, y, money(debit) if debit else "-")
    page.text(
        COL_CREDIT if credit else COL_EMPTY_CREDIT,
        y,
        money(credit) if credit else "-",
    )
    page.text(COL_BALANCE, y, money(totals.balance))
    y -= 4
    for line in row["lines"]:
        page.text(COL_DESCRIPTION, y, line)
        y -= 8
    y -= 4

    if debit:
        totals.debits += 1
        totals.total_debits = round(totals.total_debits + debit, 2)
    else:
        totals.credits_count += 1
        totals.total_credits = round(totals.total_credits + credit, 2)
    totals.expected.append(
        {
            "date": row["date"],
            "flow": "debit" if debit else "credit",
            "amount": debit or credit,
            "balance": totals.balance,
            "lead": lead,
        }
    )
    return y


def draw_summary(page, y, totals, debit_count):
    """The "Statement Summary" block printed on the last page."""
    y -= 40
    page.text(187, y, "Statement Summary")
    page.text(285, y, ": 01-12-2026 To 15-12-2026")
    y -= 28
    for x, label in [
        (22, "Brought Forward"),
        (124, "Dr Count"),
        (179, "Cr Count"),
        (243, "Total Debits"),
        (339, "Total Credits"),
        (460, "Closing Balance"),
    ]:
        page.text(x, y, label)
    y -= 28
    page.text(49, y, money(BROUGHT_FORWARD) + "CR")
    page.text(139, y, str(debit_count))
    page.text(197, y, str(totals.credits_count))
    page.text(258, y, money(totals.total_debits))
    page.text(359, y, money(totals.total_credits))
    y -= 4
    page.text(490, y, money(totals.balance) + "CR")
    y -= 24
    page.text(
        41,
        y,
        "This is a computer generated statement and does not require a "
        "signature.",
    )


def build_pages(summary_debits_override=None):
    """Lay out every page; return (pages, expected rows, summary figures)."""
    pages = [Page()]
    page = pages[0]
    draw_header(page)

    totals = Totals()
    page.text(514, 300, "Balance")
    y = FIRST_ROW_Y
    page_no = 1
    for row in ROWS:
        if row == PAGE_BREAK:
            draw_footer(page, page_no)
            page_no += 1
            page = Page()
            pages.append(page)
            page.text(514, 804, "Balance")
            y = NEXT_PAGE_FIRST_ROW_Y
            continue
        y = draw_row(page, y, row, totals)

    shown = (
        totals.debits
        if summary_debits_override is None
        else summary_debits_override
    )
    draw_summary(page, y, totals, shown)
    draw_footer(page, page_no)
    summary = {
        "broughtForward": BROUGHT_FORWARD,
        "drCount": totals.debits,
        "crCount": totals.credits_count,
        "totalDebits": totals.total_debits,
        "totalCredits": totals.total_credits,
        "closingBalance": totals.balance,
    }
    return pages, totals.expected, summary


# ---- a minimal PDF writer -----------------------------------------------


def rc4(key, data):
    """RC4 stream cipher (what the 40-bit PDF security handler uses)."""
    state = list(range(256))
    j = 0
    for i in range(256):
        j = (j + state[i] + key[i % len(key)]) % 256
        state[i], state[j] = state[j], state[i]
    out = bytearray()
    i = j = 0
    for byte in data:
        i = (i + 1) % 256
        j = (j + state[i]) % 256
        state[i], state[j] = state[j], state[i]
        out.append(byte ^ state[(state[i] + state[j]) % 256])
    return bytes(out)


PAD = bytes.fromhex(
    "28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A"
)


def pad(password):
    """Pad a password to 32 bytes as the PDF standard security handler does."""
    return (password + PAD)[:32]


def encryption(password):
    """Standard security handler, revision 2 (40-bit RC4).

    Returns (O entry, U entry, file key, document id).
    """
    owner = b"owner-only-pw"
    o_entry = rc4(hashlib.md5(pad(owner)).digest()[:5], pad(password))
    permissions = (-4) & 0xFFFFFFFF
    doc_id = hashlib.md5(b"pulse-synthetic-statement").digest()
    key = hashlib.md5(
        pad(password) + o_entry + permissions.to_bytes(4, "little") + doc_id
    ).digest()[:5]
    return o_entry, rc4(key, PAD), key, doc_id


def object_key(key, number):
    """The per-object key: file key plus the object number, hashed."""
    seed = key + number.to_bytes(3, "little") + (0).to_bytes(2, "little")
    return hashlib.md5(seed).digest()[: min(len(key) + 5, 16)]


def page_objects(pages, enc):
    """The catalog, page tree, font, pages and their content streams."""
    count = len(pages)
    page_nums = [4 + i * 2 for i in range(count)]
    kids = " ".join(f"{n} 0 R" for n in page_nums)
    objs = {
        1: b"<< /Type /Catalog /Pages 2 0 R >>",
        2: f"<< /Type /Pages /Kids [{kids}] /Count {count} >>".encode(),
        3: b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    }
    for i, page in enumerate(pages):
        page_num, content_num = page_nums[i], page_nums[i] + 1
        objs[page_num] = (
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            "/Resources << /Font << /F1 3 0 R >> >> "
            f"/Contents {content_num} 0 R >>"
        ).encode()
        data = page.stream()
        if enc:
            data = rc4(object_key(enc[2], content_num), data)
        objs[content_num] = (
            f"<< /Length {len(data)} >>\nstream\n".encode()
            + data
            + b"\nendstream"
        )
    return objs


def serialise(objs, trailer_extra):
    """Write the objects, the cross-reference table and the trailer."""
    out = bytearray(b"%PDF-1.4\n")
    offsets = {}
    for num in sorted(objs):
        offsets[num] = len(out)
        out += f"{num} 0 obj\n".encode() + objs[num] + b"\nendobj\n"
    xref = len(out)
    size = max(objs) + 1
    out += f"xref\n0 {size}\n".encode() + b"0000000000 65535 f \n"
    for num in range(1, size):
        out += f"{offsets[num]:010d} 00000 n \n".encode()
    out += (
        f"trailer\n<< /Size {size} /Root 1 0 R".encode()
        + trailer_extra
        + f" >>\nstartxref\n{xref}\n%%EOF\n".encode()
    )
    return bytes(out)


def build_pdf(pages, password=None):
    """Return the PDF bytes, locked with `password` when one is given."""
    enc = encryption(password) if password else None
    objs = page_objects(pages, enc)
    trailer_extra = b""
    if enc:
        enc_num = 4 + len(pages) * 2
        objs[enc_num] = (
            "<< /Filter /Standard /V 1 /R 2 "
            f"/O <{enc[0].hex()}> /U <{enc[1].hex()}> /P -4 >>"
        ).encode()
        trailer_extra = (
            f" /Encrypt {enc_num} 0 R /ID [<{enc[3].hex()}> <{enc[3].hex()}>]"
        ).encode()
    return serialise(objs, trailer_extra)


def write(name, data, mode="wb"):
    """Write `data` to a file next to this script."""
    path = os.path.join(HERE, name)
    if mode == "wb":
        with open(path, "wb") as handle:
            handle.write(data)
    else:
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(data)


def main():
    """Generate every fixture file."""
    pages, expected, summary = build_pages()
    write("sbi-sample.pdf", build_pdf(pages))
    write("sbi-sample-locked.pdf", build_pdf(pages, PASSWORD))
    wrong_pages, _, _ = build_pages(summary_debits_override=9)
    write("sbi-sample-mismatch.pdf", build_pdf(wrong_pages))
    details = {
        "password": PASSWORD.decode(),
        "holder": HOLDER,
        "summary": summary,
        "rows": expected,
    }
    write("sbi-sample.expected.json", json.dumps(details, indent=1), "w")
    print(
        "rows:",
        len(expected),
        "debits:",
        summary["drCount"],
        summary["totalDebits"],
        "credits:",
        summary["crCount"],
        summary["totalCredits"],
        "closing:",
        summary["closingBalance"],
    )


if __name__ == "__main__":
    main()
