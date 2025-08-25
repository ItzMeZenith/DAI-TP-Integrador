## DAI TP Integrador - API de Eventos

Requisitos: Node.js 18+, PostgreSQL 13+.

1) Copiar .env.example a .env y completar credenciales.
2) Instalar dependencias: `npm install`.
3) Ejecutar en desarrollo: `npm run dev`.

### Base de Datos

1) Crear DB indicada en `DB_NAME`.
2) Correr `db/schema.sql` y luego `db/seed.sql` en PostgreSQL.
3) Probar health: GET `http://localhost:3000/health`.
4) Registro/Login: POST `/api/user/register` y `/api/user/login`.
5) Eventos: GET `/api/event`, filtros `name`, `startdate`, `tag`, detalle `/api/event/:id`.


