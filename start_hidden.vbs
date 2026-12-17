Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\nbasn\Desktop\floorsheet-viewer"
WshShell.Run """C:\Program Files\nodejs\node.exe"" ""C:\Users\nbasn\Desktop\floorsheet-viewer\server.js""", 0, False
