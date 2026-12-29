param([string]$BaseUrl = 'https://safepath-ai-exam.onrender.com')

if (-not $env:SAFEPATH_CLOUD_LOGIN_FILE) { throw 'Set SAFEPATH_CLOUD_LOGIN_FILE to the private demo-account JSON path.' }
$accounts = Get-Content -LiteralPath $env:SAFEPATH_CLOUD_LOGIN_FILE -Raw | ConvertFrom-Json
$passenger = $accounts | Where-Object role -eq 'passenger' | Select-Object -First 1
if (-not $passenger) { throw 'Private demo-account file has no passenger.' }
$loginBody = @{ email = $passenger.email; password = $passenger.password } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "$BaseUrl/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $loginBody
if ($login.status -ne 'success' -or -not $login.accessToken) { throw 'Passenger login failed.' }
$bounds = 'minLat=40.7125&minLng=-74.0065&maxLat=40.7135&maxLng=-74.0055'
$result = Invoke-RestMethod -Uri "$BaseUrl/api/v1/heatmap?$bounds" -Headers @{ Authorization = "Bearer $($login.accessToken)" }
if ($result.status -ne 'success') { throw "Heatmap request failed: $($result.error.code)" }
foreach ($cell in $result.data.cells) {
  if ($cell.bounds.Count -ne 4 -or $cell.PSObject.Properties.Name -contains 'sourceComposition' -or
      $cell.PSObject.Properties.Name -contains 'reporter' -or $cell.PSObject.Properties.Name -contains 'location') {
    throw 'Published cell contract contains missing bounds or internal evidence.'
  }
  if ($cell.dataStatus -ne 'SUFFICIENT' -and $null -ne $cell.safetyScore) {
    throw 'Unassessed cell exposed a numeric score.'
  }
}
Write-Output "PASS: authenticated bounded viewport; published=$($result.data.meta.publishedCells), suppressed=$($result.data.meta.suppressedCells), status=$($result.data.meta.dataStatus)"
