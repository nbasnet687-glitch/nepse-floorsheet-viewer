const fs = require('fs');

const filePath = 'C:/Users/nbasn/Documents/NEPSE_Floorsheets/auto_download.py';
let code = fs.readFileSync(filePath, 'utf8');

if (!code.includes('import subprocess')) {
  code = 'import subprocess\n' + code;
}

const updateFunc = `
def trigger_website_auto_update(excel_path):
    log(f"Triggering automated website update for {excel_path}...")
    try:
        pipeline_script = r"C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\pipeline_auto_update.js"
        node_exe = "node"
        res = subprocess.run(
            [node_exe, pipeline_script, excel_path],
            cwd=r"C:\\Users\\nbasn\\Desktop\\floorsheet-viewer",
            capture_output=True,
            text=True,
            timeout=300
        )
        if res.returncode == 0:
            log(f"[SUCCESS] Website auto-update pipeline completed!\\n{res.stdout}")
        else:
            log(f"[ERROR] Website auto-update pipeline returned non-zero code {res.returncode}:\\n{res.stderr}\\n{res.stdout}")
    except Exception as e:
        log(f"[ERROR] Failed to run website auto-update pipeline: {e}")
`;

if (!code.includes('def trigger_website_auto_update')) {
  code = code.replace('def main():', updateFunc + '\ndef main():');
}

const targetCall = 'generate_powerpoint_report(df, target_pptx, today_str)';
if (code.includes(targetCall) && !code.includes('trigger_website_auto_update(target_excel)')) {
  code = code.replace(targetCall, targetCall + '\n        trigger_website_auto_update(target_excel)');
}

fs.writeFileSync(filePath, code, 'utf8');
console.log('Successfully updated auto_download.py with website auto-update trigger!');
