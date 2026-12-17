param([switch]$Abrir, [switch]$Detener, [switch]$SinCompilar, [switch]$Offline)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (!$env:JAVA_HOME -or !(Test-Path -LiteralPath "$env:JAVA_HOME\bin\java.exe")) {
    $env:JAVA_HOME = "C:\Program Files\Java\jdk-24"
}
if (!$env:CATALINA_HOME -or !(Test-Path -LiteralPath "$env:CATALINA_HOME\bin\catalina.bat")) {
    $env:CATALINA_HOME = "C:\apache-tomcat-11.0.26"
}
$env:CATALINA_BASE = Join-Path $PSScriptRoot "target\servidor"
$base = $env:CATALINA_BASE
$mvnCmd = Get-Command mvn -ErrorAction SilentlyContinue
$mvn = if ($mvnCmd) { $mvnCmd.Source } else { "C:\Program Files\NetBeans-25\netbeans\java\maven\bin\mvn.cmd" }
$jdbc = if ($env:NM_JDBC_HOME) { $env:NM_JDBC_HOME } else { Join-Path (Split-Path $PSScriptRoot) "sqljdbc_13.6\enu" }
$env:PATH = "$jdbc\auth\x64;$env:JAVA_HOME\bin;$env:PATH"
$env:CATALINA_OPTS = "--enable-native-access=ALL-UNNAMED -Dfile.encoding=UTF-8"
# Los pagos web locales no procesan dinero.
if ($env:NM_PAGOS_ACADEMICOS -eq "0") { $env:CATALINA_OPTS += " -Dnm.pagosAcademicos=false" }
else { $env:CATALINA_OPTS += " -Dnm.pagosAcademicos=true" }
$tomcat = "$env:CATALINA_HOME\bin\catalina.bat"
$puerto = 8091
$control = 18091
if ($env:NM_DATABASE -match '^(?i)NorthMedicalDB_Test_[a-zA-Z0-9]+$') { $puerto=18093; $control=18094 }
$url = "http://127.0.0.1:$puerto/northmedical/"
$enLinea = $false
try { $enLinea = (Invoke-WebRequest -UseBasicParsing -Uri ($url+'api') -TimeoutSec 3).Content -match '"inicial"' } catch {}
if ($Detener) {
    if (Test-Path -LiteralPath "$base\conf\server.xml") { & $tomcat stop }
    exit $LASTEXITCODE
}
if (!$enLinea) {
    if (!$SinCompilar) {
        $mvnArgs = if ($Offline) { @('-o', '-B', 'package') } else { @('-B', 'package') }
        & $mvn @mvnArgs
        if ($LASTEXITCODE -ne 0) { throw "Error de compilacion. Revisa la salida de Maven." }
    }
    foreach ($dir in 'conf','logs','lib','webapps','temp','work') {
        New-Item -ItemType Directory -Path "$base\$dir" -Force | Out-Null
    }
    foreach ($archivo in 'catalina.properties','web.xml','logging.properties','context.xml') {
        Copy-Item -LiteralPath "$env:CATALINA_HOME\conf\$archivo" -Destination "$base\conf" -Force
    }
    $driver = Join-Path $jdbc "jars\mssql-jdbc-13.6.0.jre11.jar"
    if (!(Test-Path -LiteralPath $driver)) {throw "Indica la carpeta enu del controlador SQL Server en NM_JDBC_HOME."}
    Copy-Item -LiteralPath $driver -Destination "$base\lib" -Force
    $token = [guid]::NewGuid().ToString('N')
    $app = [Security.SecurityElement]::Escape((Resolve-Path -LiteralPath 'target\northmedical').Path)
    @"
<Server address="127.0.0.1" port="$control" shutdown="$token">
 <Service name="Catalina">
  <Connector address="127.0.0.1" port="$puerto" protocol="HTTP/1.1" maxThreads="36" URIEncoding="UTF-8" />
  <Engine name="Catalina" defaultHost="localhost">
   <Host name="localhost" appBase="webapps" autoDeploy="false">
    <Context path="/northmedical" docBase="$app" reloadable="false">
     <CookieProcessor sameSiteCookies="strict" />
    </Context>
   </Host>
  </Engine>
 </Service>
</Server>
"@ | Set-Content -LiteralPath "$base\conf\server.xml" -Encoding UTF8
    $proc = Start-Process -FilePath "$env:SystemRoot\System32\cmd.exe" -ArgumentList ('/d /c ""'+$tomcat+'" run"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput "$base\logs\salida.log" -RedirectStandardError "$base\logs\errores.log" -PassThru
    for ($i=0;$i -lt 60;$i++) {
        Start-Sleep -Seconds 1
        if ($proc.HasExited) {break}
        try { $enLinea = (Invoke-WebRequest -UseBasicParsing -Uri ($url+'api') -TimeoutSec 3).Content -match '"inicial"' } catch {}
        if ($enLinea) {break}
    }
    if (!$enLinea) {
        Get-Content -LiteralPath "$base\logs\errores.log" -Tail 24
        throw "No se pudo iniciar. Verifica SQL Server y los registros en target\servidor\logs."
    }
}
Write-Host "North Medical disponible en $url"
if ($Abrir) { Start-Process $url }
