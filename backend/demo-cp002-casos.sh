#!/bin/bash
# Demo en vivo: ejecuta cada caso de CP-002-01 a CP-002-14 por separado,
# pausando entre cada uno para la exposición.
cd "$(dirname "$0")"

run_case() {
  local id="$1"
  local desc="$2"
  clear
  echo "=== CP-002-$id — $desc ==="
  echo "cmd: npx jest tests/unit/controllers/symptomAnalyzerController.test.ts -t \"CP-002-$id\" --verbose --coverage=false"
  echo ""
  npx jest tests/unit/controllers/symptomAnalyzerController.test.ts -t "CP-002-$id" --verbose --coverage=false
  echo ""
  read -p "Presiona Enter para el siguiente caso (CP-002-$id listo)..." _
}

run_case "01" "síntomas válidos (positivo)"
run_case "02" "lista de síntomas vacía (negativo)"
run_case "03" "omisión del campo symptoms (negativo)"
run_case "04" "tipo de dato incorrecto en symptoms (negativo)"
run_case "05" "elementos inválidos dentro de symptoms (negativo)"
run_case "06" "cantidad mínima permitida (borde/límite)"
run_case "07" "sin máximo de síntomas (borde/límite, hallazgo)"
run_case "08" "payload >10MB (error de infraestructura, corregido)"
run_case "09" "servicio de IA no disponible (error de infraestructura)"
run_case "10" "respuesta de IA incompleta (defecto funcional, corregido)"
run_case "11" "patient_age bordes 0/150 y fuera de borde -1/151 (EP/BVA)"
run_case "12" "límite de 200 caracteres por síntoma (EP/BVA)"
run_case "13" "checkExactBody rechaza campos no reconocidos (EP/BVA)"
run_case "14" "risk_factors tipo de dato incorrecto (EP/BVA)"

clear
echo "=== Demo completa: 14 casos de CP-002 ejecutados individualmente ==="
