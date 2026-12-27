param([switch]$NoOpen, [switch]$Restart)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$port = 48765
$url = "http://127.0.0.1:$port"
$server = Join-Path $root 'src\server.mjs'
function Test-CineVault {
    try { return (Invoke-RestMethod -Uri "$url/api/health" -TimeoutSec 2).app -eq 'CineVault' }
    catch { return $false }
}
function Get-CineVaultListener {
    Get-NetTCPConnection -State Listen -ErrorAction Stop |
        Where-Object { $_.LocalPort -eq $port -and $_.LocalAddress -in '127.0.0.1','0.0.0.0','::' } |
        Select-Object -ExpandProperty OwningProcess -Unique
}
function Stop-CineVaultServer {
    # A PID file can be stale. Verify the actual listener and its exact script path.
    $owners = @(Get-CineVaultListener)
    if ($owners.Count -eq 0) { return }
    if ($owners.Count -ne 1) { throw "Port $port has multiple listeners. Nothing was stopped." }
    $process = Get-Process -Id $owners[0] -ErrorAction Stop
    $info = Get-CimInstance Win32_Process -Filter "ProcessId = $($process.Id)"
    $scriptPath = [regex]::Escape($server)
    $command = '^\s*(?:"[^"]+"|\S+)\s+(?:"' + $scriptPath + '"|' + $scriptPath + ')\s*$'
    if ($info.Name -ne 'node.exe' -or $info.CommandLine -notmatch $command) {
        throw "Port $port is in use by a process that could not be verified as this CineVault installation. Nothing was stopped."
    }
    Write-Host "Stopping CineVault (PID $($process.Id))..."
    Stop-Process -InputObject $process -ErrorAction Stop
    if (-not $process.WaitForExit(5000)) { throw 'CineVault did not stop within five seconds.' }
}
try {
    if ($Restart -or -not (Test-CineVault)) {
        $node = Get-Command node.exe -ErrorAction Stop
        if (-not (Test-Path -LiteralPath $server -PathType Leaf)) { throw "Missing server script: $server" }
        if ($Restart) {
            $version = (Get-Content -Raw -LiteralPath (Join-Path $root 'package.json') | ConvertFrom-Json).version
            & $node.Source --check $server
            if ($LASTEXITCODE -ne 0) { throw 'The server script did not pass its syntax check. Nothing was stopped.' }
            Stop-CineVaultServer
        }
        $data = Join-Path $root 'data'
        New-Item -ItemType Directory -Force -Path $data | Out-Null
        $env:PORT = "$port"
        $process = Start-Process -FilePath $node.Source -ArgumentList ('"' + $server + '"') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $data 'server.log') -RedirectStandardError (Join-Path $data 'server-error.log') -PassThru
        $ready = $false
        for ($i=0; $i -lt 30; $i++) {
            if (Test-CineVault) { $ready=$true; break }
            if ($process.HasExited) { break }
            Start-Sleep -Milliseconds 350
        }
        if (-not $ready) { throw "CineVault did not start. Check data\server-error.log." }
        if ($Restart) {
            $health = Invoke-RestMethod -Uri "$url/api/health" -TimeoutSec 2
            if ($health.version -ne $version -or (Get-CineVaultListener) -ne $process.Id) {
                throw "Could not verify CineVault v$version on port $port. Check data\server-error.log."
            }
            Write-Host "CineVault v$version started (PID $($process.Id))."
        }
        $process.Id | Set-Content -LiteralPath (Join-Path $data 'server.pid')
    }
    if (-not $NoOpen) { Start-Process $url }
    Write-Host "CineVault is ready at $url"
} catch { Write-Error $_; exit 1 }
