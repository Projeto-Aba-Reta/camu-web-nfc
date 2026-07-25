# Camu — perfis públicos de pets via NFC

Plataforma multi-tenant onde cada petshop cadastra seus pets e a tag NFC aponta
para uma URL estável `/{client}/{code}`. Next.js 15 (App Router) + Supabase,
deploy único.

- Página pública: `/{client}/{code}` — renderizada no servidor, sem login.
- Dashboard do petshop: `/app`.
- Área administrativa da Camu: `/admin`.

A arquitetura e as decisões estão em
`openspec/changes/add-nfc-pet-profile-platform/`.

## Configuração

1. Crie um projeto Supabase **dedicado** a este produto.
2. Copie `.env.example` para `.env.local` e preencha:

   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Settings → API)
   - `SUPABASE_SERVICE_ROLE_KEY` (nunca exposta ao cliente)
   - `NEXT_PUBLIC_SITE_URL` — o domínio definitivo. **Esta URL vai gravada
     fisicamente nas tags**; defina antes de emitir qualquer lote.
3. Aplique as migrations de `supabase/migrations/` na ordem, pelo SQL Editor do
   Supabase ou pela CLI:

   ```bash
   supabase link --project-ref <ref>
   npm run db:push
   ```
4. Popule dados de demonstração e valide as policies. Duas opções equivalentes:

   ```bash
   supabase db reset   # roda supabase/seed.sql automaticamente
   npm run db:seed     # mesma carga via API de admin, sem a CLI
   ```

   `supabase/seed.sql` também pode ser colado direto no SQL Editor do projeto —
   é o caminho sem dependência de Node. Os dois seeds são idempotentes e usam
   senhas públicas: **não rode em produção.**

   Usuários criados: `admin@camu.local` (camu_admin),
   `dono@petshopamigo.local` (client_admin) e
   `atendente@petshopamigo.local` (client_member).
5. Suba o app:

   ```bash
   npm run dev
   ```

## Estrutura

```
app/[client]/[code]/       página pública (SSR, client anônimo)
app/(dash)/app/            dashboard do petshop
app/(admin)/admin/         área da Camu: clientes, usuários, lotes de tags
lib/supabase/              clients autenticado, anônimo e admin
lib/admin/provisioning.ts  única superfície que usa service_role
supabase/migrations/       schema, RLS, triggers e bucket
```

Todas as tabelas usam o prefixo `camu_nfc_` e nascem com Row Level Security
habilitada: **o isolamento entre petshops é garantido pelo banco**, não pela
aplicação. Ver `openspec/.../design.md`, decisão D2.

## Testes

```bash
npm test                  # unitários: código, validação, retry de colisão
npm run test:integration  # RLS e resolução de rota — exigem Supabase real
npm run test:e2e          # fluxo principal no navegador (exige seed aplicado)
```

Os testes de integração são pulados automaticamente quando as variáveis do
Supabase não estão configuradas. Para o E2E, instale o navegador uma vez com
`npx playwright install chromium`.

## Operação

- [Deploy e domínio](docs/deploy.md)
- [Gravação das tags NFC](docs/gravacao-tags.md)
- [Suporte da Camu pelo dashboard](docs/suporte-camu.md)
