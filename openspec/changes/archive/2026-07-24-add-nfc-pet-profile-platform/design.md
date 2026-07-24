# Design — Plataforma de perfis públicos via NFC

## Context

Repositório vazio: esta change define a arquitetura inicial do produto, não uma alteração incremental.
Restrições que moldam o desenho:

- **A URL é física.** Uma vez gravada na tag e entregue ao cliente, `/{client}/{id}` não pode mudar.
  Formato de rota e códigos emitidos são contrato de longo prazo.
- **O acesso principal é celular + rede móvel**, imediatamente após aproximar a tag. Tempo até o
  primeiro conteúdo visível é o critério de qualidade dominante da página pública.
- **Dados sensíveis em página aberta**: telefone e endereço do tutor ficam publicamente acessíveis para
  quem tiver o link. O controle de quais campos são públicos é requisito, não detalhe de UI.
- **Isolamento**: decisão do usuário de manter projeto Supabase dedicado (separado dos outros sites) e
  todas as tabelas prefixadas com `camu_nfc_`.

## Goals / Non-Goals

**Goals:**

- Página pública rápida, responsiva e indexável em `/{client}/{id}`.
- Cliente (petshop) edita livremente o conteúdo da tela pública, incluindo campos personalizados.
- Isolamento multi-tenant garantido no banco, não só na aplicação.
- Estrutura que aceite outros verticais de "item" no futuro sem reescrever tenant, tag e página pública.
- Superfície mínima de código: um único app Next.js, sem backend separado.

**Non-Goals:**

- Analytics de leitura da tag, login do tutor, billing, app mobile, gravação da tag via Web NFC.
- Editor visual livre (drag-and-drop de blocos). O cliente customiza dados e branding, não o layout.
- Internacionalização — pt-BR apenas.

## Decisions

### D1. Next.js 15 (App Router) + Supabase, um único deploy

A página pública precisa de renderização no servidor, e o dashboard precisa de auth, banco e upload de
arquivos. Next.js com Server Components resolve os dois em um único projeto; Supabase entrega Postgres,
Auth e Storage sem escrever camada de infraestrutura.

*Alternativas:* SPA (Vite) + API Express — descartada porque a página pública renderizaria no cliente,
o pior cenário para o carregamento pós-scan e para prévia de link. Next + Prisma + Auth.js — descartada
por exigir implementar auth, upload e políticas de acesso à mão, sem ganho para o MVP.

### D2. RLS como única fronteira de autorização

Toda tabela nasce com Row Level Security habilitada. As checagens na aplicação são conveniência de UX;
a garantia de isolamento vem das policies. Consequência prática: cada acesso ao banco usa o client
Supabase com o contexto do usuário — nunca a `service_role` key — exceto rotinas administrativas
explícitas (emissão de lote de tags), isoladas em módulo próprio no servidor.

*Alternativa:* filtrar por `tenant_id` na aplicação. Descartada: um único `where` esquecido vaza dados
de outro petshop, e o vazamento envolve endereço residencial de terceiros.

### D3. Modelo de dados

Todas as tabelas com prefixo `camu_nfc_` e RLS habilitada.

```
camu_nfc_tenants
  id uuid pk, slug text unique, name text, logo_url text, primary_color text,
  links jsonb, status text ('active'|'suspended'), created_at

camu_nfc_tenant_users
  tenant_id fk -> tenants, user_id fk -> auth.users, role text ('client_admin'|'client_member')
  pk (tenant_id, user_id); unique (user_id)   -- um usuário pertence a um único tenant

camu_nfc_platform_admins
  user_id fk -> auth.users pk                 -- superadmins da Camu

camu_nfc_pets
  id uuid pk, tenant_id fk, public_code text, name text, species text, breed text,
  photo_url text, owner_name text, owner_phone text, address text, notes text,
  lost_mode bool, published bool, created_at, updated_at
  unique (tenant_id, public_code)

camu_nfc_pet_fields
  id uuid pk, pet_id fk -> pets on delete cascade, label text, value text,
  type text ('text'|'phone'|'url'|'date'), is_public bool, position int

camu_nfc_tags
  id uuid pk, tenant_id fk, code text, pet_id fk null, status text
  ('unassigned'|'assigned'|'disabled'), created_at
  unique (tenant_id, code)
```

### D4. `camu_nfc_tags` é o registro de todos os códigos já emitidos

Existe um caminho em que a Camu emite tags antes dos pets, e outro em que o petshop cria um pet sem tag
física. Para não ter duas fontes de código, **toda** criação de código grava uma linha em
`camu_nfc_tags`; `pets.public_code` é uma cópia desnormalizada para permitir a resolução da rota pública
em uma única consulta. Linhas de `tags` nunca são excluídas — é isso que garante o requisito de que um
código desvinculado jamais seja reaproveitado por outro pet.

### D5. Código: 8 caracteres, alfabeto reduzido, sempre minúsculo

Alfabeto `23456789abcdefghijkmnpqrstuvwxyz` (32 símbolos, sem `0/o`, `1/l`) via `nanoid` com alfabeto
customizado — 40 bits de entropia, suficiente para tornar a enumeração inviável na escala do produto.
Como o alfabeto é só minúsculo, a resolução da rota normaliza o código recebido para minúsculo antes da
consulta, o que torna determinístico o cenário de capitalização diferente na URL.

Colisão é tratada por retry sobre a constraint `unique (tenant_id, code)` — não por checagem prévia,
que teria condição de corrida.

### D6. Resolução da rota pública em duas etapas

1. Consulta o pet por `slug do tenant + public_code`, filtrando tenant `active` e pet `published`.
   Encontrou → renderiza o perfil.
2. Não encontrou → consulta `camu_nfc_tags` pelo código para distinguir os estados: tag `unassigned`
   (página "tag ainda não ativada"), tag `disabled` (página "tag inativa"), nada (404).

O caso comum resolve em uma consulta; o caso raro paga a segunda.

### D7. Cache curto com revalidação por tag

A página pública usa cache do Next com revalidação por tag (`pet:<id>`), invalidada nas Server Actions de
gravação. Motivo: o modo "pet perdido" precisa refletir em segundos — cache longo transformaria a
funcionalidade mais crítica do produto em informação obsoleta.

### D8. Campos personalizados como linhas, não JSON

`camu_nfc_pet_fields` é tabela relacional em vez de coluna `jsonb` em `pets`. A visibilidade pública é
por campo, e RLS filtra por linha: com JSON, o filtro de campos privados teria de acontecer na aplicação,
justamente onde não queremos depositar a garantia (D2).

### D9. Pet como primeiro "item type"

O pedido original fala em "clientes com diversos itens atrelados", sendo pet o primeiro caso. Tenant,
tag, código, branding e página pública já são agnósticos ao tipo de item; apenas `camu_nfc_pets` carrega
colunas de domínio. Um vertical futuro (bicicleta, mala, equipamento) entra como nova tabela de item
reaproveitando o resto, ou colapsando as colunas específicas em `pet_fields`. Não abstraímos isso agora
— seria custo sem demanda confirmada.

### D10. Mutations por Server Actions, validação com Zod

Sem camada de API REST no MVP: formulários chamam Server Actions, que validam com schemas Zod
compartilhados entre cliente e servidor. Uploads vão direto ao Supabase Storage em bucket público
`pet-photos`, com validação de tipo/tamanho antes do envio e política de escrita restrita ao tenant.

### D11. Estrutura de rotas

```
app/[client]/[code]/page.tsx      página pública (SSR, client anônimo)
app/login/page.tsx
app/(dash)/app/page.tsx           dashboard: lista de pets, busca, status
app/(dash)/app/pets/new/page.tsx
app/(dash)/app/pets/[id]/page.tsx edição + preview
app/(dash)/app/settings/page.tsx  branding do tenant
app/(admin)/admin/...             camu_admin: tenants, usuários, lotes de tags
```

Risco de colisão: `/{client}` ocupa a raiz do domínio, então `login`, `app`, `admin` e `api` são slugs
reservados — a validação de slug precisa rejeitá-los explicitamente.

## Risks / Trade-offs

- **URL gravada na tag é irreversível** → slug imutável após a primeira tag emitida (requisito em
  `tenant-management`), e `camu_nfc_tags` preserva todo código já emitido.
- **Enumeração de perfis** → código aleatório de 40 bits; sem listagem pública; 404 idêntico para código
  inexistente e para código de outro tenant, para não vazar existência.
- **Exposição de dados do tutor** → visibilidade por campo, com padrão privado nos campos personalizados;
  campos privados nunca são incluídos no HTML entregue ao visitante.
- **RLS mal escrita é falha silenciosa** → testes automatizados de policy (usuário do tenant A tentando
  ler/gravar dados do tenant B, e cliente anônimo tentando ler rascunhos) fazem parte das tasks, não são
  opcionais.
- **Slugs reservados** → lista explícita de rejeição na validação; conflito descoberto tarde exigiria
  migrar clientes já com tags entregues.
- **Um usuário por tenant** (constraint `unique (user_id)`) simplifica RLS, mas impede que um mesmo
  e-mail atenda dois petshops. Aceito no MVP; remover a constraint depois exige revisar as policies.
- **Dependência de fornecedor**: Supabase concentra banco, auth e storage. Aceito pela velocidade;
  o schema é Postgres puro, então uma migração futura preserva os dados.

## Migration Plan

Produto novo, sem dados a migrar. Sequência de implantação:

1. Criar o projeto Supabase dedicado e aplicar as migrations (schema + RLS + bucket).
2. Seed: um tenant de demonstração, um `camu_admin` e pets de exemplo, para validar as policies.
3. Deploy na Vercel com domínio definitivo — **antes** de gravar qualquer tag física.
4. Emitir um lote piloto, gravar 2 a 3 tags e validar o fluxo completo em celular real.
5. Só então liberar a emissão de lotes para clientes.

Rollback: enquanto nenhuma tag física estiver em circulação, o rollback é redeploy da versão anterior.
Depois disso, a URL passa a ser compromisso permanente e o rollback não pode alterar o formato da rota.

## Open Questions

- Domínio definitivo da aplicação (`camu3d.com.br/...` ou subdomínio próprio) — precisa estar decidido
  antes do passo 3 do plano de implantação.
- Conteúdo e destino exatos do bloco de marketing fixo da Camu (texto, CTA, link).
- Criação de usuários do cliente no MVP: cadastro manual pela Camu ou convite por e-mail via Supabase
  Auth. O spec cobre o vínculo; o meio de convite ainda está em aberto.
