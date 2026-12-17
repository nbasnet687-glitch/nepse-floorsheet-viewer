from nepse import Nepse
import json

client = Nepse()
client.setTLSVerification(False)

for target_date in ['2026-11-13', '2026-11-17']:
    url = f"{client.api_end_points['floor_sheet']}?size=50&businessDate={target_date}&sort=contractId,desc"
    try:
        res = client.requestPOSTAPI(url=url, payload_generator=client.getPOSTPayloadIDForFloorSheet)
        content = res.get('floorsheets', {}).get('content', [])
        total = res.get('floorsheets', {}).get('totalElements', 0)
        pages = res.get('floorsheets', {}).get('totalPages', 0)
        print(f"Date: {target_date} -> totalElements: {total}, totalPages: {pages}, returned: {len(content)}")
        if content:
            print(f"Sample contractId: {content[0].get('contractId')}, businessDate: {content[0].get('businessDate')}")
    except Exception as e:
        print(f"Error for {target_date}: {e}")
