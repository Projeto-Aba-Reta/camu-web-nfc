## Why

Hoje o `camu_admin` provisiona clientes e tags, mas não consegue cadastrar nem editar pets: o dashboard
exige vínculo com um tenant (`requireTenantContext` manda o admin para `/admin`), e as policies de campos
personalizados e de Storage checam `camu_nfc_current_tenant_id()`, que é nulo para quem não pertence a
nenhum tenant. Na prática, para dar suporte a um petshop — corrigir um telefone, publicar um perfil,
subir uma foto — a Camu precisa hoje pedir para o próprio cliente fazer, ou criar um vínculo temporário.
O `camu_admin` é o superadmin da plataforma e deve alcançar tudo o que um `client_admin` alcança, em
qualquer cliente.

## What Changes

- O `camu_admin` passa a operar o dashboard `/app` no contexto de um **cliente ativo** que ele escolhe,
  reaproveitando as telas de pets, campos personalizados e marca já existentes.
- Um seletor de cliente aparece no cabeçalho do `/app` apenas para `camu_admin`; a escolha fica em cookie
  e vale para toda a navegação até ser trocada. Para usuários de cliente nada muda: o tenant continua
  vindo do vínculo, sem seletor.
- `camu_admin` sem cliente ativo escolhido é levado a uma tela de escolha em vez de ser redirecionado
  para `/admin`.
- A página do cliente em `/admin/tenants/[id]` ganha um atalho "Gerenciar pets", que define o cliente
  ativo e abre o dashboard já no contexto certo.
- Escrita liberada no banco para `camu_nfc_is_platform_admin()` onde hoje ela não existe: campos
  personalizados (`camu_nfc_pet_fields`) e objetos do bucket `pet-photos`.
- As consultas do dashboard passam a filtrar explicitamente pelo tenant ativo. Isso não afeta usuários de
  cliente (as policies já restringem o resultado), mas é o que impede o admin — que lê todos os tenants —
  de ver pets de clientes diferentes misturados na mesma lista.
- Toda ação de escrita do dashboard feita por um admin fica registrada em log de auditoria
  (`camu_nfc_admin_audit`), com quem fez, em qual cliente e sobre qual pet.

Sem breaking changes: nenhum comportamento de `client_admin`, `client_member` ou do visitante anônimo
muda.

## Capabilities

### New Capabilities

- `admin-tenant-context`: escolha e troca do cliente ativo pelo `camu_admin`, escopo das telas do
  dashboard sob esse cliente, e trilha de auditoria das escritas feitas pela Camu em nome de um cliente.

### Modified Capabilities

- `auth-access-control`: o papel `camu_admin` passa a ter escrita completa sobre os dados de qualquer
  tenant (pets, campos personalizados, fotos e marca), não apenas sobre tenants, tags e vínculos; e o
  acesso ao dashboard deixa de exigir vínculo com tenant para esse papel.
- `pet-profile`: cadastro, edição e exclusão de pets deixam de ser exclusivos de usuários vinculados ao
  tenant — um `camu_admin` também os executa, no cliente ativo.
- `tenant-management`: o branding, hoje restrito ao `client_admin` do próprio tenant, também pode ser
  editado por um `camu_admin` em qualquer cliente.

## Impact

- **Banco**: nova migration com policies de escrita para platform admin em `camu_nfc_pet_fields` e em
  `storage.objects` do bucket `pet-photos`; nova tabela `camu_nfc_admin_audit` com RLS.
- **Autorização da aplicação**: `lib/auth.ts` (`requireTenantContext` passa a resolver o tenant ativo do
  admin), `canEditBranding` passa a considerar o papel de plataforma.
- **Telas**: `app/(dash)/app/layout.tsx` (seletor), `app/(dash)/app/page.tsx`,
  `app/(dash)/app/pets/[id]/page.tsx`, `app/(dash)/app/pets/new/page.tsx`,
  `app/(dash)/app/settings/page.tsx`, nova rota de escolha de cliente, e
  `app/(admin)/admin/tenants/[id]/page.tsx` (atalho).
- **Server Actions**: `app/(dash)/app/pets/actions.ts` e `app/(dash)/app/settings/actions.ts` passam a
  usar o tenant ativo e a registrar auditoria quando o autor é admin.
- **Testes**: `tests/integration/rls.test.ts` (escrita do admin em pets, campos e storage; isolamento
  entre clientes preservado para usuários de tenant) e cobertura da resolução do tenant ativo.
- **Risco**: o dashboard deixa de depender apenas de RLS para o escopo por tenant no caso do admin —
  daí a auditoria e os testes de que a lista nunca mistura clientes.
