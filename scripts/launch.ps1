param([switch]$NoBrowser, [switch]$CheckOnly, [ValidateRange(1024,65525)][int]$Port = 4173)
$job = $null
$serverProcess = $null
$ErrorActionPreference = 'Stop'
try {
    $projectRoot = Split-Path -Parent $PSScriptRoot
    Set-Location -LiteralPath $projectRoot
    $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
    $nodePath = if ($nodeCommand) { $nodeCommand.Source } else { $null }
    if (-not $nodePath) {
        $packages = Get-AppxPackage -Name '*CodexPrimaryRuntime*' -ErrorAction SilentlyContinue | Sort-Object Version -Descending
        foreach ($package in $packages) {
            $candidate = Join-Path $package.InstallLocation 'dependencies\node\bin\node.exe'
            if (-not (Test-Path -LiteralPath $candidate)) { $candidate = Join-Path $package.InstallLocation 'dependencies\node\node.exe' }
            if (Test-Path -LiteralPath $candidate) { $nodePath = $candidate; break }
        }
    }
    if (-not $nodePath) { throw 'Node.js was not found. Install Node.js LTS from https://nodejs.org and try again.' }
    Add-Type -Path (Join-Path $PSScriptRoot 'launcher-job.cs')
    $job = New-Object StudioLauncherJob
    if ($CheckOnly) { Write-Output "Ready: $nodePath; process ownership available"; exit 0 }
    # Never attach to an unknown or stale service. Keep existing processes untouched.
    $requestedPort = $Port
    while ($Port -lt ($requestedPort + 10)) {
        $probe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
        try { $probe.Start(); break } catch { $Port++ } finally { $probe.Stop() }
    }
    if ($Port -ge ($requestedPort + 10)) { throw 'No free editor port. Close an old launcher and try again.' }
    if ($Port -ne $requestedPort) { Write-Output "Port $requestedPort is occupied. Starting a fresh service on $Port; existing services were not reused." }
    $env:PORT = [string]$Port
    $url = "http://127.0.0.1:$Port/"
    $server = Join-Path $PSScriptRoot 'server.mjs'
    $serverProcess = Start-Process -FilePath $nodePath -ArgumentList @(('"' + $server + '"'), ('"' + $projectRoot + '"')) -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru
    try { $job.Attach($serverProcess.Handle) } catch { Stop-Process -Id $serverProcess.Id -ErrorAction SilentlyContinue; throw }
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        if ($serverProcess.HasExited) { throw 'The editor service exited before it was ready.' }
        try { $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1; if ($response.Headers['X-Studio-Process'] -eq [string]$serverProcess.Id) { $ready = $true; break } } catch {}
        Start-Sleep -Milliseconds 100
    }
    if (-not $ready) { throw 'The editor service did not become ready.' }
    Write-Output "Homepage Studio: $url"
    Write-Output "Project: $projectRoot"
    Write-Output 'This window owns the service. Close it or press Ctrl+C to stop it.'
    if (-not $NoBrowser) { Start-Process $url }
    while (-not $serverProcess.HasExited) { Start-Sleep -Milliseconds 200 }
    if ($serverProcess.ExitCode -ne 0) { throw 'The editor service stopped unexpectedly.' }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}

finally { if ($job) { $job.Dispose() } }
