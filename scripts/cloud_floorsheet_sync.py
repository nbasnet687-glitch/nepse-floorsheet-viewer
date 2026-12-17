import os
import json
from io import StringIO
import httpx
import pandas as pd

UPLOADS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)

EXACT_COLS = [
    "contractId", "stockSymbol", "buyerMemberId", "sellerMemberId",
    "contractQuantity", "contractRate", "contractAmount", "businessDate",
    "tradeBookId", "stockId", "buyerBrokerName", "sellerBrokerName",
    "tradeTime", "securityName",
]


def main():
    api_url = "https://api.github.com/repos/SamirWagle/Nepse-All-Scraper/contents/data/floorsheet"
    resp = httpx.get(api_url, headers={"User-Agent": "NEPSE-Auto-Sync"}, timeout=20.0)
    resp.raise_for_status()
    files = sorted(
        [f for f in resp.json() if f["name"].startswith("floorsheet_") and f["name"].endswith(".csv")],
        key=lambda x: x["name"],
    )
    if not files:
        print("No floorsheet archives found.")
        return

    latest = files[-1]
    csv_resp = httpx.get(latest["download_url"], timeout=30.0)
    csv_resp.raise_for_status()
    df = pd.read_csv(StringIO(csv_resp.text))
    if df.empty:
        print("Archive CSV is empty.")
        return

    alias = {
        "contract_no": "contractId", "stock_symbol": "stockSymbol",
        "buyer": "buyerMemberId", "seller": "sellerMemberId",
        "quantity": "contractQuantity", "rate": "contractRate",
        "amount": "contractAmount", "date": "businessDate",
    }
    df = df.rename(columns={k: v for k, v in alias.items() if k in df.columns and v not in df.columns})
    for col in EXACT_COLS:
        if col not in df.columns:
            df[col] = ""

    # Determine actual session date from contractId prefix if available
    first_cid = str(df["contractId"].iloc[0])
    if len(first_cid) >= 8 and first_cid[:8].isdigit():
        actual_date = f"{first_cid[:4]}-{first_cid[4:6]}-{first_cid[6:8]}"
    else:
        actual_date = latest["name"].replace("floorsheet_", "").replace(".csv", "")

    df["stockSymbol"] = df["stockSymbol"].fillna("").astype(str).str.strip().str.upper()
    df = df[df["stockSymbol"] != ""].drop_duplicates(subset=["contractId"], keep="first")
    df["businessDate"] = actual_date
    df = df.sort_values("contractId", kind="mergesort")

    out_tsv = os.path.join(UPLOADS_DIR, f"floorsheet_{actual_date}.tsv")
    df[EXACT_COLS].to_csv(out_tsv, sep="\t", index=False)
    print(f"Saved {len(df)} unique trades to {out_tsv}")


if __name__ == "__main__":
    main()
