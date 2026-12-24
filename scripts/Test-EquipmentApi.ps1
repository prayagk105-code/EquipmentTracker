param([int]$Port = 5081)

$ErrorActionPreference = 'Stop'
$base = "http://127.0.0.1:$Port"
$process = $null
$id = $null
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$csrf = @{}
if (!$env:TRACKER_TEST_LOGIN -or !$env:TRACKER_TEST_PASSWORD) {
    throw 'Set TRACKER_TEST_LOGIN and TRACKER_TEST_PASSWORD for a provisioned test account.'
}
$credential = @{ login = $env:TRACKER_TEST_LOGIN; password = $env:TRACKER_TEST_PASSWORD }

function Start-Api {
    $dll = Join-Path $PSScriptRoot '../backend/EquipmentTracker.API/bin/Debug/net10.0/EquipmentTracker.API.dll'
    Start-Process dotnet -ArgumentList ('"{0}" --urls {1}' -f $dll, $base) -WindowStyle Hidden -PassThru -WorkingDirectory (Split-Path $dll -Parent)
}

function Request($method, $path, $expected, $body = $null, $headers = $csrf) {
    $session.Headers.Clear()
    $params = @{
        Uri = "$base$path"; Method = $method; UseBasicParsing = $true
        WebSession = $session; Headers = $headers
    }
    if ($null -ne $body) {
        $params.ContentType = 'application/json'
        $params.Body = ConvertTo-Json -InputObject $body -Compress
    }
    try {
        $response = Invoke-WebRequest @params
        $status = [int]$response.StatusCode
    } catch {
        if (!$_.Exception.Response) { throw }
        $status = [int]$_.Exception.Response.StatusCode
    }
    if ($status -ne $expected) {
        throw "$method $path returned $status, expected $expected."
    }
    if ($response.Content) { $response.Content | ConvertFrom-Json }
}

function Wait-Api {
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        try { $null = Request GET '/openapi/v1.json' 200; return }
        catch { Start-Sleep -Milliseconds 300 }
    }
    throw 'The API did not start.'
}

function Set-Session {
    $script:csrf = @{}
    $token = Request GET '/api/auth/csrf' 200
    $script:csrf = @{ 'X-CSRF-TOKEN' = $token.token }
    $null = Request POST '/api/auth/login' 200 $credential
    $token = Request GET '/api/auth/csrf' 200
    $script:csrf = @{ 'X-CSRF-TOKEN' = $token.token }
}

$env:ASPNETCORE_ENVIRONMENT = 'Development'
try {
    $process = Start-Api
    Wait-Api
    $null = Request GET '/api/equipment' 401
    $null = Request POST '/hubs/equipment/negotiate?negotiateVersion=1' 401
    $token = Request GET '/api/auth/csrf' 200
    $null = Request POST '/api/auth/login' 401 @{login = $credential.login; password = 'invalid-test-password'} @{ 'X-CSRF-TOKEN' = $token.token }
    Set-Session
    $null = Request GET '/api/equipment' 200
    $null = Request PUT '/api/equipment/2147483647' 400 @{name='Rejected'; type='Sensor'; status='Available'} @{}

    foreach ($invalid in @(
        @{name=' '; type='Sensor'; status='Available'},
        @{name='Instrument'; type=''; status='Available'},
        @{name='x' * 121; type='Sensor'; status='Available'},
        @{name='Instrument'; type='Sensor'; status='Broken'},
        @{name='Instrument'; type='Sensor'},
        @{name='Instrument'; type='Sensor'; status=1}
    )) {
        $null = Request POST '/api/equipment' 400 $invalid
    }
    foreach ($method in 'GET','PUT','DELETE') {
        $body = if ($method -eq 'PUT') { @{name='Missing'; type='Sensor'; status='Available'} }
        $null = Request $method '/api/equipment/2147483647' 404 $body
    }

    $name = "API test $([guid]::NewGuid().ToString('N'))"
    $item = Request POST '/api/equipment' 201 @{name=" $name "; type='Sonar'; status='Available'}
    $id = $item.id
    if ($item.name -cne $name) { throw 'The saved name was not trimmed.' }
    $path = "/api/equipment/$id"
    $list = Request GET '/api/equipment' 200
    if ($list.id -notcontains $id) { throw 'The created record is missing from the list.' }
    $null = Request GET $path 200
    $null = Request PUT $path 400 @{name=$name; type='Sonar'; status='broken'}
    $item = Request PUT $path 200 @{name=$name; type='Imaging sonar'; status='In use'}
    if ($item.status -cne 'In use') { throw 'The update response has the wrong status.' }

    Stop-Process -Id $process.Id
    $process.WaitForExit()
    $process = Start-Api
    Wait-Api
    Set-Session
    $item = Request GET $path 200
    if ($item.status -cne 'In use' -or $item.type -cne 'Imaging sonar') { throw 'The update did not persist.' }
    $null = Request DELETE $path 204
    $id = $null
    $null = Request GET $path 404
    $null = Request DELETE $path 404
    $null = Request POST '/api/auth/logout' 204
    $null = Request GET '/api/auth/session' 401
    $null = Request GET '/api/equipment' 401
    Write-Output 'PASS: CRUD, validation, missing IDs, persistence across restart, and deletion.'
    Write-Output 'PASS: unauthorized API and hub, invalid login, CSRF, authenticated CRUD, and logout.'
} finally {
    if ($id) {
        try { $null = Request DELETE "/api/equipment/$id" 204 } catch { Write-Warning "Could not clean up API test equipment $id." }
    }
    if ($process -and !$process.HasExited) { Stop-Process -Id $process.Id }
}
