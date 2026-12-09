@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
    echo Error: instala Node.js 22.22 o superior y vuelve a ejecutar.
    goto error
)

where npm >nul 2>nul
if errorlevel 1 (
    echo Error: npm no esta disponible. Reinstala Node.js.
    goto error
)

node -e "const [m,n]=process.versions.node.split('.').map(Number); process.exit(m > 22 || (m === 22 && n >= 22) ? 0 : 1)"
if errorlevel 1 (
    echo Error: necesitas Node.js 22.22 o superior.
    goto error
)
set "REPO=https://github.com/mrdasher-col/Go-agent-Bot.git"

:menu
echo.
echo === Instalador de Go-agent-Bot ===
echo 1^) Instalar
echo 2^) Salir
set "OPCION="
set /p "OPCION=Opcion: "

if "%OPCION%"=="1" goto instalar
if "%OPCION%"=="2" exit /b 0
echo Opcion no valida.
goto menu

:instalar
where git >nul 2>nul
if errorlevel 1 (
    echo Error: instala Git antes de continuar.
    goto error
)

where node >nul 2>nul
if errorlevel 1 (
    echo Error: instala Node.js 22 o superior antes de continuar.
    goto error
)

where npm >nul 2>nul
if errorlevel 1 (
    echo Error: npm no esta disponible. Reinstala Node.js.
    goto error
)

where winget >nul 2>nul
if errorlevel 1 (
    echo Error: winget no esta disponible para instalar Visual C++ Build Tools.
    goto error
)

set "CARPETA="
set /p "CARPETA=Carpeta de instalacion [Go-agent-Bot]: "
if not defined CARPETA set "CARPETA=Go-agent-Bot"

if exist "%CARPETA%\.git\" (
    echo Usando repositorio existente: "%CARPETA%"
) else (
    if exist "%CARPETA%" (
        echo Error: la carpeta ya existe y no es un repositorio Git.
        goto error
    )
    git clone "%REPO%" "%CARPETA%"
    if errorlevel 1 goto error
)

if not exist "%CARPETA%\.env" (
    if not exist "%CARPETA%\.env.example" (
        echo Error: no se encontro .env.example.
        goto error
    )
    ren "%CARPETA%\.env.example" ".env"
    if errorlevel 1 goto error
) else (
    echo Se conserva el .env existente.
)

set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
set "VS_PATH="

if exist "%VSWHERE%" (
    for /f "usebackq delims=" %%I in (`"%VSWHERE%" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VS_PATH=%%I"
)

if not defined VS_PATH (
    echo Instalando Visual C++ Build Tools para better-sqlite3...
    winget install --id Microsoft.VisualStudio.2022.BuildTools --exact --source winget --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
    if errorlevel 1 goto error
)

echo Instalando dependencias...
pushd "%CARPETA%"
if errorlevel 1 goto error
call npm install
set "NPM_ERROR=%ERRORLEVEL%"
popd

if not "%NPM_ERROR%"=="0" (
    echo Error: npm install fallo. Revisa Node.js y las herramientas de C++.
    goto error
)

where code >nul 2>nul
if errorlevel 1 (
    start "" notepad "%CARPETA%\.env"
) else (
    code --wait "%CARPETA%\.env"
)

echo Listo. Para iniciar: cd "%CARPETA%" ^&^& npm start
goto menu

:error
echo.
echo La instalacion no pudo completarse.
pause
goto menu