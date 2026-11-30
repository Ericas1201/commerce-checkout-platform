# Despliegue en AWS

Esta guía publica el frontend en **S3 + CloudFront** y el backend con PostgreSQL en una **EC2 mediante SSH**. Los scripts construyen las imágenes localmente, las transfieren a la instancia y conservan los datos en un volumen Docker estable.

> Los artefactos están preparados en el repositorio. El despliegue real requiere una cuenta AWS, recursos provisionados, DNS y secretos; no se afirma que ya se haya ejecutado.

## 1. Recursos previos

### Frontend

- Bucket S3 privado con Block Public Access.
- Distribución CloudFront con Origin Access Control (OAC) y acceso al bucket.
- Respuestas de error `403` y `404` redirigidas a `/index.html` con código `200` para soportar Vue Router.
- Dominio HTTPS del frontend, por ejemplo `app.example.com`.

### Backend

- EC2 Linux con Docker Engine y Docker Compose.
- Acceso SSH para el usuario de despliegue.
- Security Group: `22` solo para la IP administrativa, `80` y `443` públicos. No publicar `3000` ni `5432`.
- Dominio del API, por ejemplo `api.example.com`, apuntando a la IP pública de la instancia.
- Docker Compose local, AWS CLI, rsync y SSH en la máquina que despliega.

## 2. Secretos en EC2

Prepara manualmente estos archivos en la instancia; no se copian desde la máquina local:

```text
/opt/commerce-checkout-platform/.env
/opt/commerce-checkout-platform/backend/.env
```

Usa como referencia:

- `infra/ec2/.env.example`: dominio y credenciales PostgreSQL para Compose.
- `infra/ec2/backend.env.example`: configuración de NestJS, CORS y proveedor de pagos.

La contraseña de `DATABASE_URL` debe coincidir con `POSTGRES_PASSWORD`. `CORS_ORIGINS` debe contener el dominio HTTPS del frontend. El backend usa `PAYMENT_PROVIDER_PUBLIC_KEY` para tokenizar tarjetas cifradas con JWE y `PAYMENT_PROVIDER_PRIVATE_KEY` para crear y consultar transacciones; no requiere variables de Widget ni URL de redirección del proveedor.

```bash
chmod 600 /opt/commerce-checkout-platform/.env \
  /opt/commerce-checkout-platform/backend/.env
```

## 3. Desplegar backend y PostgreSQL

Desde la raíz del repositorio:

```bash
EC2_HOST=ec2-XX-XX-XX-XX.compute-1.amazonaws.com \
EC2_USER=ubuntu \
SSH_KEY=/ruta/segura/llave.pem \
./infra/scripts/deploy-ec2.sh
```

El script:

1. Construye imágenes `linux/amd64` del backend runtime y de herramientas.
2. Comprime y transfiere ambas imágenes por SSH/rsync.
3. Carga las imágenes en EC2.
4. Inicia PostgreSQL.
5. Ejecuta migraciones con el contenedor temporal `backend-tools`.
6. Inicia backend y Caddy, que termina HTTPS y redirige al API.

Para ejecutar el seed inicial una sola vez:

```bash
RUN_SEED=true EC2_HOST=... EC2_USER=ubuntu SSH_KEY=... ./infra/scripts/deploy-ec2.sh
```

No uses `RUN_SEED=true` como paso obligatorio de cada despliegue.

Comprobación externa:

```bash
curl https://api.example.com/api/health
```

El webhook del proveedor debe apuntar a:

```text
https://api.example.com/api/payments/payment_provider/webhook
```

## 4. Desplegar frontend

```bash
S3_BUCKET=commerce-checkout-frontend \
CLOUDFRONT_DISTRIBUTION_ID=EXXXXXXXXXXXXX \
VITE_API_BASE_URL=https://api.example.com/api \
AWS_PROFILE=mi-perfil \
./infra/scripts/deploy-frontend.sh
```

`VITE_API_BASE_URL` se incorpora durante el build. Si cambia el dominio del API, hay que recompilar y publicar nuevamente. El script falla si el bundle conserva `http://localhost:3000`.

## 5. Persistencia de PostgreSQL

El volumen se declara con el nombre fijo:

```text
commerce_checkout_postgres_data
```

Se conserva al recrear contenedores y al ejecutar nuevos despliegues. Nunca uses `docker compose down -v` ni borres ese volumen. Cambiar `POSTGRES_PASSWORD` no modifica la contraseña de una base ya inicializada.

La persistencia no reemplaza los backups. Para generar un `pg_dump` comprimido en `backups/`:

```bash
EC2_HOST=... EC2_USER=ubuntu SSH_KEY=... ./infra/scripts/backup-postgres.sh
```

Para copiarlo además a un bucket S3 privado:

```bash
S3_BACKUP_BUCKET=commerce-checkout-backups \
EC2_HOST=... EC2_USER=ubuntu SSH_KEY=... \
./infra/scripts/backup-postgres.sh
```

Prueba periódicamente la restauración en un entorno separado y configura snapshots EBS para proteger el disco.

## 6. Rollback

El script asigna `IMAGE_TAG` con fecha y hora. Para volver a una imagen anterior que todavía exista en EC2:

```bash
cd /opt/commerce-checkout-platform
export BACKEND_IMAGE_TAG=YYYYMMDDHHMMSS
docker compose -f docker-compose.prod.yml up -d backend caddy
```

Conserva las imágenes necesarias para rollback y evita limpiezas automáticas indiscriminadas.

## 7. Validación posterior

- `GET https://api.example.com/api/health` devuelve `database: up`.
- CloudFront carga `/` y rutas profundas al recargar.
- El frontend no contiene URLs `localhost`.
- CORS solo permite el dominio del frontend.
- Catálogo, carrito y checkout funcionan con el API HTTPS.
- PostgreSQL no es accesible públicamente.
- Un segundo despliegue conserva productos, carritos y compras.
- Existe un backup reciente y su restauración fue comprobada.
