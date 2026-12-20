# Skill: dynamodb-ranking-contract

Usar al tocar ranking/persistencia.

## Alcance
- Contrato tabla DynamoDB (PK/SK/GSI), idempotencia y validaciones.
- Cliente de ranking (local/AWS) detrás de interfaz.
- Scripts create-table/seed/read.

## Reglas
- Nunca imprimir secretos ni leer/mostrar ~/.aws/credentials.
- Usar AWS_PROFILE/AWS_SDK_LOAD_CONFIG; permisos mínimos.
- Validar payload (nombre, score, rangos, schemaVersion).
- No explorar/mutar tablas AWS fuera de la tabla del proyecto.
