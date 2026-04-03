# CYBER INTEL HUB - PRD (Product Requirements Document)

## Original Problem Statement
Crear una plataforma web avanzada, futurista e interactiva enfocada en ciberseguridad, hacking ético y análisis de amenazas globales. Centro Global de Inteligencia de Ciberseguridad con IA.

## User Choices
- **IA Integration**: Emergent LLM Key (gratuito)
- **Mapas**: Ambos (3D Globe.gl + 2D Leaflet) con toggle
- **Autenticación**: No, acceso público directo
- **Shodan.io**: Integración REAL con API key del usuario

## Architecture
- **Frontend**: React + TailwindCSS + Globe.gl + Leaflet + Chart.js
- **Backend**: FastAPI + MongoDB + Shodan API
- **AI**: Emergent LLM Key con GPT-5.2

## User Personas
1. **Estudiante de Ciberseguridad**: Aprende conceptos y herramientas
2. **Profesional de Seguridad**: Consulta información técnica y vulnerabilidades reales
3. **Investigador**: Analiza tendencias, datos de ataques y dispositivos expuestos

## Core Requirements (Static)
- [x] Mapa 3D interactivo con ataques en tiempo real
- [x] Mapa 2D alternativo con toggle
- [x] 8 sistemas de IA especializados
- [x] Panel de estadísticas dinámicas
- [x] Feed de ataques en vivo
- [x] Búsqueda de infraestructura tipo Shodan (simulada)
- [x] **NUEVO: Integración REAL con Shodan.io**
- [x] Sección de noticias
- [x] Diseño futurista (cyan, verde neón, dark mode)

## What's Been Implemented

### January 2026 - MVP
- Dashboard con globo 3D y estadísticas
- Sistema Multi-IA con 8 especialidades
- Feed de ataques simulados
- Búsqueda de infraestructura simulada

### April 2026 - Shodan.io Integration
- **Búsqueda por IP** (GRATIS): Consulta datos reales de hosts
- **Búsqueda General** (PREMIUM): Requiere créditos de Shodan
- **Búsqueda por CVE** (FUNCIONAL): Consulta información de CVEs
- Muestra: IP, Puerto, País, Ciudad, Org, Servicios, Vulnerabilidades
- Mapa con ubicación de dispositivos vulnerables
- Panel de detalles del host con servicios expuestos

### Backend Endpoints Shodan
- `/api/shodan/info` - Info de la API (plan, créditos)
- `/api/shodan/host/{ip}` - Detalles de un host (GRATIS)
- `/api/shodan/search` - Búsqueda general (PREMIUM)
- `/api/shodan/cve/{cve_id}` - Info de CVE
- `/api/shodan/vuln-search` - Buscar sistemas vulnerables

## Test Results
- Backend: 100% (20/20 tests passed)
- Frontend: 100% (all Shodan features working)
- Overall: 100% success rate

## Prioritized Backlog

### P0 (Critical) - Done
- [x] Globo 3D funcionando
- [x] Sistema Multi-IA operativo
- [x] Integración Shodan.io real

### P1 (High Priority)
- [ ] WebSockets para actualización en tiempo real
- [ ] Upgrade a plan de pago de Shodan para búsquedas masivas

### P2 (Medium Priority)
- [ ] Integración con NewsAPI real
- [ ] Alertas sonoras opcionales
- [ ] Exportar reportes de vulnerabilidades

### P3 (Low Priority)
- [ ] Autenticación de usuarios
- [ ] Dashboard personalizable
- [ ] Historial de búsquedas Shodan

## Next Tasks
1. Considerar upgrade del plan de Shodan para desbloquear búsquedas masivas
2. Añadir más visualizaciones de vulnerabilidades
3. Integrar alertas para CVEs críticos
