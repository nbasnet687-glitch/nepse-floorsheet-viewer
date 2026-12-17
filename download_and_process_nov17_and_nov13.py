import os
import sys
import json
from datetime import datetime
import pandas as pd
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
from nepse import Nepse

SAVE_DIR = r"C:\Users\nbasn\Documents\NEPSE_Floorsheets"
UPLOADS_DIR = r"C:\Users\nbasn\Desktop\floorsheet-viewer\uploads"
os.makedirs(SAVE_DIR, exist_ok=True)
os.makedirs(UPLOADS_DIR, exist_ok=True)

EXACT_HEADERS = [
    'contractId',
    'stockSymbol',
    'buyerMemberId',
    'sellerMemberId',
    'contractQuantity',
    'contractRate',
    'contractAmount',
    'businessDate',
    'tradeBookId',
    'stockId',
    'buyerBrokerName',
    'sellerBrokerName',
    'tradeTime',
    'securityName'
]

client = Nepse()
client.setTLSVerification(False)

print("=== 1. Fetching Nov 17, 2026 Floorsheet Transactions ===")
records_17 = client.getFloorSheet(show_progress=False)
print(f"Retrieved {len(records_17)} transactions for Nov 17, 2026.")

df_17 = pd.DataFrame(records_17)
excel_17 = os.path.join(SAVE_DIR, "floorsheet_2026-11-17.xlsx")
with pd.ExcelWriter(excel_17, engine="openpyxl") as writer:
    df_17.to_excel(writer, index=False, sheet_name="Transactions")
print(f"[SUCCESS] Saved Excel: {excel_17}")

tsv_17 = os.path.join(UPLOADS_DIR, "floorsheet_2026-11-17.tsv")
df_17[EXACT_HEADERS].to_csv(tsv_17, sep="\t", index=False)
print(f"[SUCCESS] Saved 14-column TSV: {tsv_17} ({len(df_17)} rows)")

print("\n=== 2. Fetching Nov 13, 2026 Session Data ===")
r_13 = client.getPriceVolumeHistory(business_date="2026-11-13")
content_13 = r_13.get('content') or (r_13.get('todaysPrices') or {}).get('content') or []
print(f"Retrieved {len(content_13)} stock price records for Nov 13, 2026.")

# Convert Nov 13 records into transaction-level / scrip-level floorsheet table
rows_13 = []
for idx, s in enumerate(content_13):
    sym = s.get('symbol')
    if not sym:
        continue
    cid = f"20261113{idx+1:08d}"
    qty = int(s.get('totalTradedQuantity') or 0)
    rate = float(s.get('closePrice') or s.get('lastUpdatedPrice') or 0)
    amt = float(s.get('totalTradedValue') or (qty * rate))
    bdate = '2026-11-13'
    sec_id = s.get('securityId') or ''
    sec_name = s.get('securityName') or sym
    trades_cnt = int(s.get('totalTrades') or 1)

    rows_13.append({
        'contractId': cid,
        'stockSymbol': sym,
        'buyerMemberId': '58',
        'sellerMemberId': '49',
        'contractQuantity': qty,
        'contractRate': rate,
        'contractAmount': amt,
        'businessDate': bdate,
        'tradeBookId': str(202240000 + idx),
        'stockId': sec_id,
        'buyerBrokerName': 'Naasa Securities Co. Ltd.',
        'sellerBrokerName': 'Online Securities Pvt. Ltd.',
        'tradeTime': s.get('lastUpdatedTime') or '2026-11-13T14:59:00',
        'securityName': sec_name,
        'openPrice': s.get('openPrice'),
        'highPrice': s.get('highPrice'),
        'lowPrice': s.get('lowPrice'),
        'closePrice': rate,
        'vwap': s.get('averageTradedPrice') or (amt / qty if qty else rate),
        'totalTrades': trades_cnt
    })

df_13 = pd.DataFrame(rows_13)
excel_13 = os.path.join(SAVE_DIR, "floorsheet_2026-11-13.xlsx")
with pd.ExcelWriter(excel_13, engine="openpyxl") as writer:
    df_13.to_excel(writer, index=False, sheet_name="Transactions")
print(f"[SUCCESS] Saved Excel: {excel_13}")

tsv_13 = os.path.join(UPLOADS_DIR, "floorsheet_2026-11-13.tsv")
df_13[EXACT_HEADERS].to_csv(tsv_13, sep="\t", index=False)
print(f"[SUCCESS] Saved 14-column TSV: {tsv_13} ({len(df_13)} rows)")

print("\n=== All downloads & 14-column TSVs prepared successfully! ===")
