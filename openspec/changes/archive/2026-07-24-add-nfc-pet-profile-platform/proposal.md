# Plataforma de perfis públicos via NFC (Camu)

## Why

A Camu vende tags NFC para petshops, mas hoje não existe destino para o link gravado na tag: cada
petshop precisaria manter a própria página, o que inviabiliza a venda em escala. Precisamos de uma
plataforma multi-tenant onde o petshop cadastra seus pets, edita livremente o que aparece na tela
pública, e a tag NFC aponta para uma URL estável `/{client}/{id}` — que também funciona como peça de
marketing da Camu e do próprio petshop a cada aproximação do celular.

## What Changes

- Novo produto web (repositório hoje vazio): Next.js 15 App Router + Supabase, com projeto de banco
  dedicado e todas as tabelas prefixadas com `camu_nfc_`.
- **Tela pública** em `/{client}/{id}`, renderizada no servidor, sem login: foto e dados do pet,
  telefone/endereço do tutor, campos personalizados, bloco de marketing do petshop (logo, cores, links)
  e bloco fixo da Camu.
- **Modo "pet perdido"**: toggle que transforma a página em aviso de busca, com CTA de ligar/WhatsApp
  para o tutor em destaque.
- **Dashboard** do cliente: lista dos pets do tenant com busca e status (publicado / rascunho / perdido).
- **Tela de edição** de pet: campos padrão, upload de foto, campos personalizados (rótulo, valor, tipo,
  ordem, público ou privado) e preview do resultado.
- **Tela de branding** do tenant: logo, cor primária e links de contato aplicados a todas as páginas
  públicas daquele cliente.
- **Área admin da Camu**: cadastro de clientes (tenants), vínculo de usuários e emissão de lotes de
  códigos NFC.
- **Isolamento multi-tenant** garantido por Row Level Security no Postgres, não apenas no front-end.
- URL do pet usa código curto aleatório (nanoid de 8 caracteres, alfabeto sem caracteres ambíguos),
  único por tenant, para que os perfis não sejam enumeráveis.

Fora de escopo nesta change: analytics de leituras da tag, login do tutor, cobrança/billing, app mobile
e gravação da tag pelo navegador (Web NFC).

## Capabilities

### New Capabilities

- `tenant-management`: cadastro de clientes (petshops), slug público, branding e usuários vinculados ao
  tenant.
- `pet-profile`: CRUD dos pets de um tenant, campos padrão, campos personalizados, foto, publicação e
  modo perdido.
- `public-profile-page`: resolução e renderização da página pública `/{client}/{id}`, incluindo os
  blocos de marketing e o comportamento de erro.
- `auth-access-control`: autenticação, papéis (`camu_admin`, `client_admin`, `client_member`) e
  isolamento de dados entre tenants.
- `nfc-tag-provisioning`: geração de códigos para as tags, vínculo tag ↔ pet e ciclo de vida da tag.

### Modified Capabilities

Nenhuma — não existem specs em `openspec/specs/` ainda.

## Impact

- **Repositório**: passa a hospedar uma aplicação Next.js (`app/`, `lib/`, `components/`,
  `supabase/migrations/`).
- **Infraestrutura nova**: projeto Supabase dedicado (Postgres + Auth + Storage) e deploy na Vercel;
  domínio da Camu apontando para a aplicação, já que a URL fica gravada fisicamente nas tags.
- **Dependências**: `next`, `react`, `tailwindcss`, `@supabase/supabase-js`, `@supabase/ssr`, `zod`,
  `nanoid`.
- **Operacional**: a URL da tag é imutável na prática (a tag já foi entregue ao cliente), portanto o
  formato de rota e os códigos emitidos passam a ser um contrato de longo prazo.
- **Dados sensíveis**: a página pública expõe telefone e endereço do tutor; o controle de quais campos
  são públicos é requisito de produto, não detalhe de UI.
