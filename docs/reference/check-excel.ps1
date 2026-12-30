# Checks the files of "Export" page by page against the official schema. Excel itself only says that a file is broken.
#   powershell -ExecutionPolicy Bypass -File docs/reference/check-excel.ps1 -Files <folder with .xlsx> -Schemas <folder with .xsd>
# The schemas are a part of the standard ECMA-376 (ecma-international.org, also called ISO/IEC 29500), parts 2 and 4: sml.xsd
# "transitional" with all it imports, opc-contentTypes.xsd and opc-relationships.xsd, all of them in one folder.
param([Parameter(Mandatory)][string]$Files, [Parameter(Mandatory)][string]$Schemas)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-Schema($name) {
  $settings = New-Object System.Xml.XmlReaderSettings -Property @{ DtdProcessing = 'Ignore'; XmlResolver = (New-Object System.Xml.XmlUrlResolver) }
  $set = New-Object System.Xml.Schema.XmlSchemaSet -Property @{ XmlResolver = (New-Object System.Xml.XmlUrlResolver) }
  [void]$set.Add([NullString]::Value, [System.Xml.XmlReader]::Create((Join-Path (Resolve-Path $Schemas) $name), $settings))
  $set.Compile()
  , $set
}
$sheets = Read-Schema 'sml.xsd'
$types = Read-Schema 'opc-contentTypes.xsd'
$links = Read-Schema 'opc-relationships.xsd'

$wrong = 0
foreach ($file in Get-ChildItem $Files -Filter *.xlsx) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($file.FullName)
  foreach ($page in $zip.Entries) {
    $found = New-Object System.Collections.ArrayList
    $settings = New-Object System.Xml.XmlReaderSettings -Property @{ ValidationType = 'Schema'; ValidationFlags = 'ReportValidationWarnings' }
    $settings.Schemas = if ($page.FullName -like '*.rels') { $links } elseif ($page.FullName -like '*Types*.xml') { $types } else { $sheets }
    $settings.add_ValidationEventHandler({ param($from, $event) [void]$found.Add("line $($event.Exception.LineNumber): $($event.Message)") })
    $reader = [System.Xml.XmlReader]::Create($page.Open(), $settings)
    while ($reader.Read()) { }
    $wrong += $found.Count
    "$($file.Name)  $($page.FullName)  $($found.Count) problems"
    $found | Select-Object -First 5 | ForEach-Object { "    $_" }
  }
  $zip.Dispose()
}
"$wrong problems"
exit [int]($wrong -gt 0)
