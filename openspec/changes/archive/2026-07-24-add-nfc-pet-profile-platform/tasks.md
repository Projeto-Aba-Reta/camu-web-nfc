# Tasks — Plataforma de perfis públicos via NFC

## 1. Bootstrap do projeto

- [x] 1.1 Inicializar app Next.js 15 (App Router, TypeScript, Tailwind, ESLint) na raiz do repositório
- [x] 1.2 Adicionar dependências: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `nanoid`
- [ ] 1.3 Criar o projeto Supabase dedicado e registrar as variáveis em `.env.local` + `.env.example` (URL, anon key, service role key) — arquivos e leitura centralizada em `lib/env.ts` prontos; **falta criar o projeto no Supabase e preencher as chaves** (ação manual)
- [x] 1.4 Criar `lib/supabase/server.ts` e `lib/supabase/client.ts` (clients autenticado, anônimo e admin isolado)
- [x] 1.5 Definir layout base, tipografia e tokens de cor da Camu em `app/layout.tsx` + config do Tailwind

## 2. Banco de dados, RLS e seed

- [x] 2.1 Migration com as tabelas `camu_nfc_tenants`, `camu_nfc_tenant_users`, `camu_nfc_platform_admins` (design D3)
- [x] 2.2 Migration com `camu_nfc_pets`, `camu_nfc_pet_fields`, `camu_nfc_tags`, incluindo as constraints `unique (tenant_id, public_code)` e `unique (tenant_id, code)`
- [x] 2.3 Funções auxiliares SQL `camu_nfc_current_tenant_id()` e `camu_nfc_is_platform_admin()` para uso nas policies
- [x] 2.4 Habilitar RLS em todas as tabelas e escrever as policies de usuário autenticado (isolamento por tenant, `client_member` sem escrita em branding)
- [x] 2.5 Policies de leitura anônima: apenas pets `published` de tenants `active`, `pet_fields` com `is_public = true`, e branding do tenant
- [x] 2.6 Criar bucket `pet-photos` no Storage com policy de escrita restrita ao tenant e leitura pública
- [x] 2.7 Script de seed: um `camu_admin`, um tenant de demonstração com branding, dois pets (um publicado, um rascunho) e campos personalizados público/privado
- [x] 2.8 Gerar tipos TypeScript a partir do schema e expor em `lib/database.types.ts`

## 3. Códigos e tags

- [x] 3.1 Implementar `lib/codes.ts` com nanoid de 8 caracteres, alfabeto `23456789abcdefghijkmnpqrstuvwxyz` e normalização para minúsculo (design D5)
- [x] 3.2 Implementar geração de código com retry sobre violação de unicidade, gravando sempre uma linha em `camu_nfc_tags` (design D4)
- [x] 3.3 Ação de emissão de lote de tags para um tenant, com status `unassigned`
- [x] 3.4 Exportação do lote como lista de URLs completas prontas para gravação
- [x] 3.5 Ações de vincular, desvincular, desativar e reativar tag, com as validações do spec `nfc-tag-provisioning`

## 4. Autenticação e controle de acesso

- [x] 4.1 Tela `/login` com e-mail e senha e mensagem de erro genérica
- [x] 4.2 Middleware de sessão Supabase e proteção das rotas `/app` e `/admin`, com redirect de retorno pós-login
- [x] 4.3 Helper `getCurrentUserContext()` retornando usuário, tenant e papel para uso nos layouts
- [x] 4.4 Guard da área administrativa restrito a `camu_admin`; usuários de cliente são redirecionados para `/app`
- [x] 4.5 Logout e encerramento de sessão

## 5. Validação e domínio compartilhado

- [x] 5.1 Schemas Zod de tenant (slug, cor hexadecimal, links) incluindo rejeição dos slugs reservados `login`, `app`, `admin`, `api` (design D11)
- [x] 5.2 Schemas Zod de pet e de campo personalizado (rótulo obrigatório, tipos permitidos, telefone discável)
- [x] 5.3 Regra de negócio: modo perdido exige telefone do tutor cadastrado
- [x] 5.4 Regra de negócio: slug imutável quando o tenant já possui tags emitidas

## 6. Página pública `/{client}/{id}`

- [x] 6.1 Rota `app/[client]/[code]/page.tsx` com a resolução em duas etapas do design D6
- [x] 6.2 Estados de erro: 404 amigável, página "tag ainda não ativada" e página "tag inativa"
- [x] 6.3 Layout mobile-first do perfil: foto, nome, dados padrão e campos personalizados públicos na ordem definida
- [x] 6.4 Botões de contato do tutor (ligar e WhatsApp), ocultos quando não há telefone
- [x] 6.5 Bloco de marketing do cliente (logo, nome, links) com fallback para a identidade Camu quando o branding está vazio
- [x] 6.6 Bloco fixo de marketing da Camu, posicionado abaixo dos contatos no modo perdido
- [x] 6.7 Banner de destaque do modo "pet perdido" com contatos na primeira dobra
- [x] 6.8 `generateMetadata` com título e Open Graph do pet, com imagem padrão quando não há foto
- [x] 6.9 Cache com revalidação por tag `pet:<id>` e invalidação nas mutations (design D7)

## 7. Dashboard do cliente

- [x] 7.1 Layout `/app` com navegação, identificação do tenant e ação de logout
- [x] 7.2 Lista de pets do tenant com foto, nome, código público e link direto para a página pública
- [x] 7.3 Busca por nome do pet, nome do tutor e código
- [x] 7.4 Indicadores de status: publicado, rascunho e pet perdido
- [x] 7.5 Estado vazio com chamada para cadastrar o primeiro pet

## 8. Edição de pet

- [x] 8.1 Formulário de criação em `/app/pets/new` gerando código público e linha em `camu_nfc_tags`
- [x] 8.2 Formulário de edição em `/app/pets/[id]` com os campos padrão
- [x] 8.3 Upload de foto com validação de tipo (JPEG/PNG/WebP) e tamanho (5 MB), preservando a foto anterior em caso de erro
- [x] 8.4 Editor de campos personalizados: adicionar, remover, definir tipo, alternar visibilidade pública e reordenar
- [x] 8.5 Toggles de publicação e de modo perdido, com o bloqueio do 5.3
- [x] 8.6 Preview da página pública refletindo o formulário e a visibilidade dos campos
- [x] 8.7 Exclusão de pet com confirmação, removendo campos personalizados em cascata

## 9. Branding do tenant

- [x] 9.1 Tela `/app/settings` com logo, cor primária e links de contato
- [x] 9.2 Upload do logo com as mesmas validações de imagem
- [x] 9.3 Modo somente leitura para `client_member`
- [x] 9.4 Aplicação do branding nas páginas públicas do tenant via variáveis CSS

## 10. Área administrativa da Camu

- [x] 10.1 Listagem de tenants com status e contagem de pets
- [x] 10.2 Criação de tenant com validação de slug e das palavras reservadas
- [x] 10.3 Suspensão e reativação de tenant
- [x] 10.4 Vínculo de usuários ao tenant com escolha de papel
- [x] 10.5 Tela de emissão e exportação de lotes de tags (tarefas 3.3 e 3.4)

## 11. Testes

- [x] 11.1 Testes de RLS: usuário do tenant A não lê nem grava dados do tenant B
- [x] 11.2 Testes de RLS anônima: rascunhos, campos privados e tabelas de gestão inacessíveis
- [x] 11.3 Testes de resolução de rota: código válido, inexistente, de outro tenant, tenant suspenso, pet em rascunho, tag `unassigned` e tag `disabled`
- [x] 11.4 Testes de geração de código: formato, alfabeto e retry em colisão
- [x] 11.5 E2E do fluxo principal: login → cadastrar pet → adicionar campo personalizado → publicar → abrir a URL pública → ativar modo perdido e ver o banner
- [x] 11.6 Teste de regressão da imutabilidade do slug com tags emitidas

> 11.1–11.3 e 11.6 rodam contra um Supabase real (`npm run test:integration`) e
> são pulados sem as variáveis de ambiente; 11.5 exige `npx playwright install
> chromium` e o seed aplicado. Só 11.4 e a validação (`npm test`) rodam offline.

## 12. Deploy e validação em campo

- [ ] 12.1 Definir o domínio definitivo e configurar na Vercel (bloqueia a gravação de qualquer tag) — critérios de escolha em `docs/deploy.md`; **decisão pendente**
- [ ] 12.2 Configurar variáveis de ambiente de produção e aplicar as migrations no projeto Supabase — procedimento em `docs/deploy.md`
- [ ] 12.3 Deploy e verificação da página pública em celular real, com uma tag gravada — roteiro em `docs/deploy.md`
- [ ] 12.4 Conferir a prévia do link ao compartilhar em mensageiro (Open Graph) — roteiro em `docs/deploy.md`
- [ ] 12.5 Emitir o lote piloto e registrar o procedimento operacional de gravação das tags — procedimento registrado em `docs/gravacao-tags.md`; **a emissão do lote piloto depende de 12.1–12.3**
