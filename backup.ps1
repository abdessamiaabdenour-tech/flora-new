$source = Get-Location
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$destination = Join-Path $source.Path "flora_backup_$timestamp.zip"
$excludeList = @("node_modules", ".git", "dist", ".agent", ".gemini", "extracted-v6", "flora_deploy.zip")

Write-Host "Starting backup to $destination..."

# Create a temporary directory for filtering
$tempDirName = "temp_backup_$timestamp"
$tempDirPath = Join-Path $env:TEMP $tempDirName
New-Item -ItemType Directory -Path $tempDirPath -Force | Out-Null

Write-Host "Copying files to temporary directory (excluding large folders)..."

# Use Get-ChildItem to copy files while excluding specified directories
Get-ChildItem -Path $source.Path -Exclude $excludeList | ForEach-Object {
    $itemPath = $_.FullName
    $destPath = Join-Path $tempDirPath $_.Name
    if ($_.PSIsContainer) {
        Copy-Item -Path $itemPath -Destination $destPath -Recurse -Force -Exclude $excludeList
    } else {
        Copy-Item -Path $itemPath -Destination $destPath -Force
    }
}

Write-Host "Compressing files..."
Compress-Archive -Path "$tempDirPath\*" -DestinationPath $destination -Force

Write-Host "Cleaning up..."
Remove-Item -Path $tempDirPath -Recurse -Force

Write-Host "Backup completed successfully: $destination"
Get-Item $destination | Select-Object Name, @{Name="Size(MB)";Expression={$_.Length / 1MB}}
