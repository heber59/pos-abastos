---
name: pos-dependencias
description: Selecciona o verifica versiones de runtimes, frameworks, librerías e imágenes base para POS Abastos cuando una entrega las incorpora, actualiza o condiciona.
---

# Dependencias de POS Abastos

1. Consulta la documentación oficial vigente, las notas de lanzamiento y, si
   existe, la tabla de soporte de cada componente antes de proponer una versión.
   Confirma también los requisitos oficiales de las dependencias relacionadas.
2. Elige la versión LTS más reciente y compatible cuando el proyecto publique
   LTS. Para componentes sin LTS, elige la versión estable más reciente que sea
   compatible. Usa versiones preliminares solo con acuerdo explícito del usuario
   y una justificación registrada.
3. Comprueba la matriz de compatibilidad que corresponda al cambio, por
   ejemplo Node.js, Next.js, NestJS, gestor de paquetes y herramientas de
   compilación. Si la opción más reciente es incompatible, registra la
   alternativa soportada y la restricción. Si faltan fuentes oficiales o la
   compatibilidad es incierta, registra qué falta por comprobar.
4. Mantén reproducibles las instalaciones con las versiones declaradas y el
   archivo de bloqueo que corresponda. Limita las actualizaciones al alcance de
   la entrega. Verifica la instalación y las comprobaciones que afecte el cambio.
5. Registra en el ADR la versión elegida, la fecha, los enlaces oficiales,
   el criterio LTS o estable, la compatibilidad y cualquier excepción. Enlaza
   esa evidencia al entregar el PR. En revisión, contrasta las versiones
   declaradas y resueltas con esa evidencia.
