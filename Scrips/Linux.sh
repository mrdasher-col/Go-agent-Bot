#!/usr/bin/env bash
set -euo pipefail

REPO="https://github.com/mrdasher-col/Go-agent-Bot.git"

instalar() {
    for herramienta in git node npm nano; do
        if ! command -v "$herramienta" >/dev/null 2>&1; then
            echo "Error: no se encontró $herramienta. Instálalo y vuelve a intentarlo."
            return 1
        fi
    done

    read -r -p "Carpeta de instalación [Go-agent-Bot]: " carpeta
    carpeta=${carpeta:-Go-agent-Bot}

    if [[ -d "$carpeta/.git" ]]; then
        echo "Usando repositorio existente: $carpeta"
    elif [[ -e "$carpeta" ]]; then
        echo "Error: la carpeta ya existe y no es un repositorio Git."
        return 1
    else
        git clone "$REPO" "$carpeta" || return 1
    fi

    if [[ ! -f "$carpeta/.env" ]]; then
        if [[ -f "$carpeta/.env.example" ]]; then
            mv "$carpeta/.env.example" "$carpeta/.env" || return 1
        else
            echo "Error: no se encontró .env.example."
            return 1
        fi
    else
        echo "Se conserva el .env existente."
    fi

    echo "Instalando dependencias..."
    (cd "$carpeta" && npm install) || return 1

    echo "Abriendo .env en nano. Guarda los cambios al terminar."
    nano "$carpeta/.env"

    echo "Listo. Para iniciar: cd \"$carpeta\" && npm start"
}

while true; do
    echo
    echo "=== Instalador de Go-agent-Bot ==="
    echo "1) Instalar"
    echo "2) Salir"
    read -r -p "Opción: " opcion

    case "$opcion" in
        1) instalar || echo "La instalación no pudo completarse." ;;
        2) exit 0 ;;
        *) echo "Opción no válida." ;;
    esac
done