# PIB Login (plaintext) + Music Search (SEED)

## DB:
```bash
createdb -h localhost -p 5431 -U postgres pib
psql -h localhost -p 5431 -U postgres -d pib -f db/schema.sql


server: cd server && cp .env.example .env && npm install && npm run dev

client: cd client && cp .env.example .env && npm install && npm run dev
```
Demo účty: `test/password123`, `alice/alice123`, `bob/bob123`, `eva/secret`, `mike/1234`.
