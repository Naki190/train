[Setup]
AppName=ims_ai
AppVersion=1.0
DefaultDirName=C:\ims_ai
DefaultGroupName=ims_ai
OutputDir=AI_TOOL_SETUP
OutputBaseFilename=setup
Compression=lzma
SolidCompression=yes
DiskSpanning=yes             
PrivilegesRequired=admin


[Files]
Source: "dist\app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\AI_TOOL"; Filename: "{app}\ims_ai.exe"
Name: "{group}\Uninstall AI_TOOL"; Filename: "{uninstallexe}"
