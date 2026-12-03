# Guru's Educa

## Rodando o projeto

### Opção A: com PostgreSQL instalado
1. Instale o PostgreSQL na sua maquina
2. `cp apps/api/.env.example apps/api/.env` e coloque sua senha na DATABASE_URL
3. `npm install`
4. `npm run db:migrate` (cria o banco gurus_educa se ele nao existir)
5. Em dois terminais: `npm run dev:api` e `npm run dev:web`

### Opção B: sem PostgreSQL instalado (banco local em PGlite)
O PGlite roda um PostgreSQL em processo e o expõe na porta 5432, sem exigir
instalação de banco no sistema.

1. `npm install`
2. `cp apps/api/.env.example apps/api/.env` e ajuste `DATABASE_URL` para
   `postgresql://postgres:postgres@127.0.0.1:5432/postgres?schema=public`
   (troque os secrets por valores aleatórios)
3. Terminal 1: `npm run db:local -w apps/api`
4. Terminal 2: `npm run db:migrate -w apps/api` (cria o schema)
5. Terminal 3: `npm run db:roles -w apps/api` (cria as roles STUDENT/TEACHER/ADMIN)
6. Terminal 4: `npm run dev:api`
7. Terminal 5: `npm run dev:web`

O seed completo (`npm run db:seed -w apps/api`) cria escola, cursos e usuários
de exemplo e **falha no PGlite** (`P2011` em `user.upsert`); use `db:roles` no
 lugar dele quando estiver na Opção B.

## Chamadas privadas

As chamadas de áudio e vídeo usam WebRTC via LiveKit, com Socket.IO para
sinalização. Para ativá-las, configure `LIVEKIT_URL`, `LIVEKIT_API_KEY` e
`LIVEKIT_API_SECRET` em `apps/api/.env`; a URL precisa ser acessível pelo
navegador e as chaves devem permanecer somente na API. Configure também
`CORS_ORIGINS` com a origem do frontend e reinicie os servidores. Para acesso
pela internet, o LiveKit deve estar publicado com HTTPS/WSS e TURN configurado.

Os convites recebidos são exibidos enquanto a página Conversas estiver aberta.
Sem a configuração LiveKit, o restante do chat continua funcionando, mas a API
responde que chamadas não estão configuradas.

## Cadastro

O fluxo de cadastro depende da API no ar em `http://localhost:3333` (ou na URL
definida em `VITE_API_URL`). Sem a API, a tela exibe "Não foi possível conectar
à API. Verifique se o servidor está em execução."
