#!/usr/bin/env python3
"""
Builds the synthetic SBI-style statements used by the import specs. Standard library only.

    python3 cypress/fixtures/statements/make-fixture.py

Writes next to this file:
  sbi-sample.pdf            a made-up statement in the layout of an SBI "Statement of Account"
  sbi-sample-locked.pdf     the same file protected with the password "unlock-test" (PDF standard security, 40-bit RC4)
  sbi-sample-mismatch.pdf   the same file whose summary claims one more debit than it has (to show the warning)
  sbi-sample.expected.json  what the importer should read from it

Every name, number and amount here is invented. Nothing comes from a real statement.
"""
import hashlib
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
PASSWORD = b"unlock-test"
HOLDER = "Mr. Test Holder Q"

# ---- the made-up transactions -------------------------------------------------------------------------------
# type line, date, [narration lines], debit, credit, inline description on the date line (optional)
BRANCH = ["0097735162098 AT 63718 SME", "TESTTOWN"]
ROWS = [
    dict(lead="DEP TFR", date="04/12/2026", credit=45000.00, lines=["UPI/CR/611111111111/ACMEC", "ORP/ICIC/acme@icici/SALARY"] + BRANCH),
    dict(lead="WDL TFR", date="05/12/2026", debit=3606.00, lines=["UPI/DR/622222222222/KREDITB", "EE/HDFC/kreditbee@hdfc/emi"] + BRANCH),
    dict(lead="WDL TFR", date="05/12/2026", debit=16000.00, lines=["UPI/DR/633333333333/RAVIK", "UMAR/SBIN/ravi@sbi/rent"] + BRANCH),
    dict(lead="DEP TFR", date="08/12/2026", credit=3493.00, lines=["UPI/CR/644444444444/DEEN", "AS/SBIN/deena@sbi/rent"] + BRANCH),
    "PAGEBREAK",
    dict(lead="WDL TFR", date="09/12/2026", debit=2000.00, lines=["UPI/DR/688888888888/AMRIS", "HK/SBIN/amrish@sbi/trip"] + BRANCH),
    dict(lead="ATM WDL ATM CASH", date="10/12/2026", debit=4000.00, lines=["601510008884 TESTTOWN", "TESTTOWNxyz"]),
    dict(lead="DEP TFR", date="11/12/2026", credit=100.00, inline="UPI/CR/655555555555/Mr", lines=["Sam/IOBA/sam@iob/Paym"] + BRANCH),
    dict(lead="WDL TFR", date="12/12/2026", debit=120.00, lines=["UPI/DR/666666666666/Rapido/YESB/rapido@yes/ride"] + BRANCH),
    dict(lead="WDL TFR", date="12/12/2026", debit=2880.00, lines=["UPI/DR/699999999999/TANGEDC", "O/IDIB/tangedco@i/TANG"] + BRANCH),
    "PAGEBREAK",
    dict(lead="DEP TFR", date="13/12/2026", credit=150.00, lines=["UPI/CR/677777777777/TESTHOL", "DER/CNRB/test@cnrb/self"] + BRANCH),
    dict(lead="WDL TFR", date="14/12/2026", debit=10000.00, lines=["UPI/DR/600000000001/ADITYA", "K/SBIN/aditya@sbi/money"] + BRANCH),
    dict(lead=None, date="14/12/2026", debit=49.20, inline="89051528 635988 28NOV26 01DEC26", lines=[]),
]
BROUGHT_FORWARD = 1000.00


def money(n):
    whole, frac = f"{n:.2f}".split(".")
    # Indian digit grouping: the last three digits, then pairs
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return ",".join(groups + [tail]) + "." + frac if groups else tail + "." + frac


def esc(s):
    return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


class Page:
    def __init__(self):
        self.ops = []

    def text(self, x, y, s):
        self.ops.append(f"BT /F1 8 Tf {x} {y} Td ({esc(s)}) Tj ET")

    def stream(self):
        return "\n".join(self.ops).encode("latin-1")


def build_pages(summary_debits_override=None):
    pages = [Page()]
    p = pages[0]
    # page 1 header, shaped like the real one
    for y, x, s in [(816, 524, "Welcome:"), (804, 256, "As on 15-12-2026"), (800, 469, HOLDER), (776, 219, "STATEMENT OF ACCOUNT"), (740, 343, "State Bank of India"), (720, 344, "Testtown"), (628, 68, "Date of Statement"), (348, 203, "Statement From")]:
        p.text(x, y, s)
    p.text(285, 348, ": 01-12-2026 to 15-12-2026")

    balance = BROUGHT_FORWARD
    expected = []
    debits = credits = 0
    total_d = total_c = 0.0
    y = 300
    p.text(514, y, "Balance")
    y -= 24
    page_no = 1
    for r in ROWS:
        if r == "PAGEBREAK":
            p.text(269, 84, "Page no.")
            p.text(313, 84, str(page_no))
            page_no += 1
            p = Page()
            pages.append(p)
            p.text(514, 804, "Balance")
            y = 776
            continue
        lead = r["lead"]
        if lead:
            if lead.startswith("ATM WDL"):
                p.text(138, y, "ATM WDL")
                p.text(182, y, "ATM CASH")
            else:
                p.text(138, y, lead)
            y -= 8
        debit = r.get("debit")
        credit = r.get("credit")
        balance = round(balance - (debit or 0) + (credit or 0), 2)
        p.text(27, y, r["date"])
        p.text(82, y, r["date"])
        if r.get("inline"):
            p.text(138, y, r["inline"])
        p.text(304, y, "-")
        p.text(352 if debit else 304 + 48, y, money(debit) if debit else "-")
        p.text(430 if credit else 446, y, money(credit) if credit else "-")
        p.text(512, y, money(balance))
        y -= 4
        for line in r["lines"]:
            p.text(138, y, line)
            y -= 8
        y -= 4
        if debit:
            debits += 1
            total_d = round(total_d + debit, 2)
        else:
            credits += 1
            total_c = round(total_c + credit, 2)
        expected.append(dict(date=r["date"], flow="debit" if debit else "credit", amount=debit or credit, balance=balance, lead=lead))

    # summary block, as printed on the last page
    y -= 40
    p.text(187, y, "Statement Summary")
    p.text(285, y, ": 01-12-2026 To 15-12-2026")
    y -= 28
    p.text(22, y, "Brought Forward")
    p.text(124, y, "Dr Count")
    p.text(179, y, "Cr Count")
    p.text(243, y, "Total Debits")
    p.text(339, y, "Total Credits")
    p.text(460, y, "Closing Balance")
    y -= 28
    p.text(49, y, money(BROUGHT_FORWARD) + "CR")
    p.text(139, y, str(summary_debits_override if summary_debits_override is not None else debits))
    p.text(197, y, str(credits))
    p.text(258, y, money(total_d))
    p.text(359, y, money(total_c))
    y -= 4
    p.text(490, y, money(balance) + "CR")
    y -= 24
    p.text(41, y, "This is a computer generated statement and does not require a signature.")
    p.text(269, 84, "Page no.")
    p.text(313, 84, str(page_no))
    summary = dict(broughtForward=BROUGHT_FORWARD, drCount=debits, crCount=credits, totalDebits=total_d, totalCredits=total_c, closingBalance=balance)
    return pages, expected, summary


# ---- a minimal PDF writer ------------------------------------------------------------------------------------

def rc4(key, data):
    s = list(range(256))
    j = 0
    for i in range(256):
        j = (j + s[i] + key[i % len(key)]) % 256
        s[i], s[j] = s[j], s[i]
    out = bytearray()
    i = j = 0
    for b in data:
        i = (i + 1) % 256
        j = (j + s[i]) % 256
        s[i], s[j] = s[j], s[i]
        out.append(b ^ s[(s[i] + s[j]) % 256])
    return bytes(out)


PAD = bytes.fromhex("28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A")


def pad(pw):
    return (pw + PAD)[:32]


def encryption(password):
    """PDF standard security handler, revision 2 (40-bit RC4). Returns (O, U, key)."""
    owner = b"owner-only-pw"
    o = rc4(hashlib.md5(pad(owner)).digest()[:5], pad(password))
    p = (-4) & 0xFFFFFFFF
    doc_id = hashlib.md5(b"pulse-synthetic-statement").digest()
    key = hashlib.md5(pad(password) + o + p.to_bytes(4, "little") + doc_id).digest()[:5]
    u = rc4(key, PAD)
    return o, u, key, doc_id


def object_key(key, num):
    return hashlib.md5(key + num.to_bytes(3, "little") + (0).to_bytes(2, "little")).digest()[: min(len(key) + 5, 16)]


def build_pdf(pages, password=None):
    objs = {}
    n_pages = len(pages)
    page_nums = [4 + i * 2 for i in range(n_pages)]
    objs[1] = b"<< /Type /Catalog /Pages 2 0 R >>"
    objs[2] = ("<< /Type /Pages /Kids [" + " ".join(f"{n} 0 R" for n in page_nums) + f"] /Count {n_pages} >>").encode()
    objs[3] = b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
    enc = encryption(password) if password else None
    for i, page in enumerate(pages):
        pn, cn = page_nums[i], page_nums[i] + 1
        objs[pn] = f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {cn} 0 R >>".encode()
        data = page.stream()
        if enc:
            data = rc4(object_key(enc[2], cn), data)
        objs[cn] = f"<< /Length {len(data)} >>\nstream\n".encode() + data + b"\nendstream"
    trailer_extra = b""
    if enc:
        enc_num = 4 + n_pages * 2
        objs[enc_num] = f"<< /Filter /Standard /V 1 /R 2 /O <{enc[0].hex()}> /U <{enc[1].hex()}> /P -4 >>".encode()
        trailer_extra = f" /Encrypt {enc_num} 0 R /ID [<{enc[3].hex()}> <{enc[3].hex()}>]".encode()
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
    out += f"trailer\n<< /Size {size} /Root 1 0 R".encode() + trailer_extra + f" >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(out)


def main():
    pages, expected, summary = build_pages()
    with open(os.path.join(HERE, "sbi-sample.pdf"), "wb") as f:
        f.write(build_pdf(pages))
    with open(os.path.join(HERE, "sbi-sample-locked.pdf"), "wb") as f:
        f.write(build_pdf(pages, PASSWORD))
    wrong_pages, _, _ = build_pages(summary_debits_override=9)
    with open(os.path.join(HERE, "sbi-sample-mismatch.pdf"), "wb") as f:
        f.write(build_pdf(wrong_pages))
    with open(os.path.join(HERE, "sbi-sample.expected.json"), "w") as f:
        json.dump(dict(password=PASSWORD.decode(), holder=HOLDER, summary=summary, rows=expected), f, indent=1)
    print("rows:", len(expected), "debits:", summary["drCount"], summary["totalDebits"], "credits:", summary["crCount"], summary["totalCredits"], "closing:", summary["closingBalance"])


if __name__ == "__main__":
    main()
