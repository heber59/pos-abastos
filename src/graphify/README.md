# Grafo local de AlPos

Índice estructural para orientar cambios complejos sin cargar todo el
repositorio en contexto. Se genera con [Graphify](https://github.com/Graphify-Labs/graphify)
v0.9.132, parser SQL incluido, sobre código, migraciones, pruebas y scripts
versionados en `apps/api` y `apps/web`. Las rutas son relativas al repositorio.

- `GRAPH_REPORT.md`: resumen y comunidades (consulta secciones pertinentes).
- `graph.json`: datos para CLI; **no abrir ni adjuntar completos al prompt**.
- `metadata.json`: huella de fuentes, versión y cobertura del índice.
- `refresh.py`: crea un entorno temporal de análisis de archivos permitidos;
  no indexa configuración privada, datos reales, dependencias ni compilaciones.

## Consultar desde la raíz

Instala las herramientas en un entorno virtual separado del repositorio;
no es una dependencia del POS ni requiere configurar Graphify globalmente.

```powershell
python -m venv ../alpos-graphify-venv
../alpos-graphify-venv/Scripts/python.exe -m pip install -r src/graphify/requirements.txt
../alpos-graphify-venv/Scripts/python.exe src/graphify/refresh.py --check
$env:GRAPHIFY_BACKEND = "none"
$env:GRAPHIFY_QUERY_LOG_DISABLE = "1"
../alpos-graphify-venv/Scripts/python.exe -m graphify def CashSaleService --graph src/graphify/graph.json
../alpos-graphify-venv/Scripts/python.exe -m graphify query "CashSaleService" --graph src/graphify/graph.json --budget 800 --depth 1
```

En Linux/macOS usa `../alpos-graphify-venv/bin/python`. Para regenerar tras
cambios estructurales o antes de una tarea de alto impacto con índice
desactualizado, ejecuta el mismo `refresh.py` sin `--check` y revisa el diff
generado. Los archivos nuevos deben estar en el índice de Git para incluirse;
los cambios no versionados, secretos, respaldos y archivos de producción quedan
fuera. No se instala un hook ni se llama a servicios de modelos: solo AST local.

Usa el grafo como puntero, no como verdad absoluta: el parser puede omitir
símbolos y algunas conexiones son inferidas. Verifica las fuentes; si no
encuentras una relación, busca directamente en el código.
