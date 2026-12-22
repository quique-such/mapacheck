#!/bin/sh
# Tipos, tests y pruebas en navegador a la vez. Falla si falla cualquiera.
npm run -s lint & lint=$!
npm test -s & tests=$!
npx playwright test
resultado=$?
wait $lint || resultado=1
wait $tests || resultado=1
exit $resultado
