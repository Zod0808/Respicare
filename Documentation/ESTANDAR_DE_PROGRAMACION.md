# Estándar de Programación — RespiCare

## 1. Información General

| Campo | Detalle |
|:---|:---|
| **Nombre del proyecto** | RespiCare — Sistema Web y Móvil para la Detección de Enfermedades Respiratorias en Tacna |
| **Institución / Asignatura** | Universidad Privada de Tacna (EPIS) — Construcción de Software II |
| **Docente** | Mag. Ricardo Eduardo Valcárcel Alvarado |
| **Responsables** | Chávez Linares, Cesar Fabian y Paja de la Cruz, Piero Alexander — equipo de desarrollo |
| **Fecha** | 13 de diciembre de 2026 |
| **Versión del documento** | 1.0.0 |
| **Alcance** | `backend/` (Node.js/TypeScript), `web/` (React 19 / CRA), `mobile/` (Capacitor + React), `ai-services/` (Python/FastAPI) |

Este documento describe las convenciones de codificación **realmente vigentes** en el repositorio de RespiCare, extraídas de la configuración de herramientas (ESLint, Prettier, tsconfig, Flake8/Black/Mypy) y de los patrones aplicados de forma consistente en el código fuente (no son reglas aspiracionales: cada regla citada aquí está activa y verificable en un archivo de configuración o en el propio código).

## 2. Objetivo

Unificar el estilo y la estructura del código entre los cuatro componentes del sistema (backend, web, mobile, ai-services) para que cualquier integrante del equipo pueda leer, mantener y extender el código de los demás sin fricción, y para que el linting/formato se apliquen de forma automática y no dependan de la disciplina manual de cada desarrollador.

## 3. Convenciones generales de nomenclatura

| Elemento | Convención | Ejemplo real |
|---|---|---|
| Archivo que exporta una clase/modelo | PascalCase | `User.ts`, `MedicalHistory.ts`, `AppError.ts` |
| Archivo que exporta funciones/módulo | camelCase | `alertController.ts`, `asyncHandler.ts`, `encryption.ts` |
| Clases, interfaces, tipos (TS) | PascalCase | `class AppError`, `interface UserDocument`, `type AIReviewStatus` |
| Variables, funciones, métodos | camelCase | `findByEmail`, `applyFieldEncryption`, `comparePassword` |
| Constantes de módulo (arrays/mapas fijos) | UPPER_SNAKE_CASE | `ALERT_CHANNELS`, `PRIORITY_WEIGHTS`, `INSTITUTIONAL_API_SCOPES` |
| Enums de dominio (valores string) | snake_case / lower_case | `'critical_symptom'`, `'pending_signature'`, `'apple_health'` |
| Rutas REST | kebab-case, plural | `/api/v1/health-centers/nearby` |

## 4. Encabezado de documentación obligatorio (backend)

Todo archivo fuente del backend (controllers, services, routes, models, middleware, utils, validators, scripts — 235 archivos lo cumplen a la fecha) **debe** iniciar con un bloque de comentario con este formato fijo:

```ts
/**
 * Nombre de Objeto: <NombreDelArchivo>
 * Fecha de Creación: AAAA-MM-DD
 * Propietario: <Nombre del autor>
 * Requerimiento: <RF-XXX / RNF-XXX / Transversal-Infraestructura — el que aplique>
 * Descripción: <Qué hace el archivo y por qué existe>
 */
```

Esto permite trazar cada archivo a un requerimiento funcional o no funcional sin depender de herramientas externas de trazabilidad.

## 5. Backend — Node.js / TypeScript (`backend/`)

### 5.1 Linting (ESLint, `.eslintrc.json`)
- Parser `@typescript-eslint/parser` sobre `tsconfig.json`; extiende `eslint:recommended` + `plugin:@typescript-eslint/recommended` + `recommended-requiring-type-checking`.
- Reglas en modo `warn` (no bloquean el build, pero se revisan): `no-console`, `complexity` (máx. 15), `max-lines-per-function` (máx. 80 líneas), `no-explicit-any`, `explicit-function-return-type`, `no-floating-promises`, `no-misused-promises`, `no-unsafe-*` (assignment/member-access/call/return/argument), `require-await`, `only-throw-error`.
- `no-unused-vars` permite prefijo `_` para parámetros intencionalmente no usados (`^_`).
- Se excluyen del lint: `dist/`, `node_modules/`, archivos `.js` sueltos, `*.generated.ts`, `**/__tests__/**`, `*.test.ts`, `*.spec.ts`.

### 5.2 Formato (Prettier)
Comillas simples, punto y coma obligatorio, `printWidth` 100, `tabWidth` 2 (sin tabs), `trailingComma: "es5"`, `arrowParens: "always"`, `endOfLine: "lf"`.

### 5.3 TypeScript (`tsconfig.json`)
`strict: true`, target `ES2020`, módulo `commonjs`. Path aliases obligatorios en vez de rutas relativas largas: `@/controllers/*`, `@/models/*`, `@/services/*`, `@/domain/*`, `@/application/*`, `@/infrastructure/*`, `@/interface-adapters/*`, etc. (definidos en `baseUrl: "./src"`).

### 5.4 Arquitectura de carpetas (Clean Architecture)
```
backend/src/
  domain/            → entities/, value-objects/, repositories/, use-cases/
  application/        → services/
  infrastructure/     → repositories/, container/
  interface-adapters/ → controllers/, routes/, dtos/
  models/              → esquemas Mongoose (acceso a datos)
  middleware/, utils/, validators/, scripts/, jobs/
```
El código nuevo que represente una regla de negocio debe ubicarse en `domain/` o `application/`, no directamente en `controllers/`.

### 5.5 Manejo de errores
Todo error de negocio se lanza como `AppError` (`utils/AppError.ts`): `new AppError(message, statusCode, code?, field?)`. Los controladores async se envuelven con `asyncHandler()` (`utils/asyncHandler.ts`) para propagar rechazos de promesas a `next()` sin try/catch repetido.

### 5.6 Validación de entradas
Los endpoints usan `express-validator` (`validators/*.ts`, un archivo por dominio: `authValidators.ts`, `medicalHistoryValidators.ts`, `consentLogValidators.ts`, etc.) antes de llegar al controlador.

### 5.7 Datos sensibles
Los campos con PII (nombre, teléfono, diagnóstico, notas clínicas, firmas, etc.) se cifran en reposo con AES-256-GCM vía `applyFieldEncryption(Schema, ['campo1', 'campo2'])` (`utils/encryption.ts`). Las contraseñas se hashean con bcrypt (`BCRYPT_ROUNDS`, 12 por defecto) en un hook `pre('save')`; las API keys institucionales usan bcrypt con 10 rounds (`InstitutionalApiClient.hashKey`).

### 5.8 Pruebas
Jest + ts-jest + Supertest. Patrones: `**/tests/**/*.test.ts`, `**/__tests__/**/*.ts`. Umbral de cobertura configurado en `jest.config.js`: `branches 50%`, `functions/lines/statements 70%` (el proyecto reporta cobertura real por encima de ese umbral, ver `docs/testing/CATALOGO_PRUEBAS.md`).

## 6. Web — React 19 / Create React App (`web/`)
- ESLint vía `"eslintConfig": { "extends": ["react-app"] }` en `package.json` (configuración estándar de CRA, no un `.eslintrc` propio).
- Estructura: `src/components/`, `src/pages/`, `src/services/`, `src/contexts/`, `src/theme/`, `src/utils/`, `src/tests/`.
- Convenciones (README): commits con Conventional Commits, código con ESLint + Prettier, pruebas con Jest + React Testing Library + Cypress (E2E), documentación con JSDoc.

## 7. Mobile — Capacitor + React (`mobile/`)
- Sin `.eslintrc`/`eslint.config` propio en la raíz del paquete; sigue las mismas convenciones declaradas en su README: commits Conventional Commits, código ESLint + Prettier, pruebas Jest + Testing Library + Detox (E2E), documentación JSDoc + READMEs.
- Estructura de tests: `__tests__/services/`, `__tests__/components/`, `__tests__/integration/`, `__tests__/offline/`, `__tests__/sync/`, `e2e/`.

## 8. Servicio de IA — Python / FastAPI (`ai-services/`)
Configuración real en `pyproject.toml` y `.flake8`:
- **Black**: `line-length = 100`, `target-version = ['py311']`. Excluye `.venv`, `migrations`, `models`, `__pycache__`.
- **Flake8**: `max-line-length = 100`, `max-complexity = 10`. Ignora `E203, E266, E501, W503, F401` (delegados a Black/Pylint). `__init__.py` ignora `F401` (imports re-exportados).
- **Mypy**: Python 3.11, `warn_return_any = true`, `disallow_untyped_defs = false` (tipado gradual, no estricto en toda la base).
- **Bandit** (seguridad estática): excluye `venv/`, `tests/`, `migrations/`; omite `B101` (uso de `assert`).
- Pruebas: pytest + pytest-asyncio.

## 9. Convenciones de control de versiones
- Commits en formato **Conventional Commits** (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, etc.), tal como se observa en el historial real del repositorio.
- Flujo de contribución (según README de `backend/` y `mobile/`): fork → feature branch → seguir convenciones de código → escribir tests → pull request.

## 10. Resumen de herramientas por componente

| Componente | Lint | Formato | Tests | Tipado |
|---|---|---|---|---|
| backend | ESLint (`@typescript-eslint`) | Prettier | Jest + Supertest | TypeScript `strict` |
| web | ESLint (`react-app`) | Prettier | Jest + RTL + Cypress | JavaScript/JSX |
| mobile | ESLint (convención README) | Prettier | Jest + Testing Library + Detox | JavaScript/TSX |
| ai-services | Flake8 (`max-complexity 10`) | Black | pytest + pytest-asyncio | Mypy (gradual) |
