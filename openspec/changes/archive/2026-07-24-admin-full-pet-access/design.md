## Context

O dashboard `/app` foi desenhado para um usuário que pertence a exatamente um tenant. Todo o escopo por
cliente é implícito: as queries não filtram `tenant_id` porque as policies já reduzem o resultado ao tenant
do usuário (design D2 da change original), e o tenant do contexto vem de `camu_nfc_tenant_users`.

O `camu_admin` não se encaixa nesse desenho por dois motivos independentes:

1. **Não chega às telas.** `requireTenantContext` (`lib/auth.ts:56`) redireciona quem não tem vínculo:
   admin vai para `/admin`, os demais para `/app/sem-acesso`.
2. **Não escreve tudo.** As policies de leitura e de escrita de `camu_nfc_pets` já têm
   `or camu_nfc_is_platform_admin()`, mas duas fronteiras ficaram de fora:
   `camu_nfc_pet_fields_write_member` (migration `20260724000400_rls.sql:124`) e as quatro policies de
   `storage.objects` (`20260724000600_storage.sql`), que comparam só com
   `camu_nfc_current_tenant_id()` — nulo para o admin. Ou seja, hoje um admin criaria o pet mas falharia ao
   salvar campos personalizados e ao subir a foto.

Há ainda um efeito colateral do ponto 2 estar resolvido: como o admin **lê** pets de todos os tenants, a
lista do dashboard — que confia na policy para escopar — passaria a misturar clientes. O escopo, para esse
papel, precisa ser explícito na aplicação.

Restrições que continuam valendo: RLS é a fronteira de autorização; nenhuma tabela nova sem RLS; nada de
service-role key em caminho de request de usuário; produto em pt-BR.

## Goals / Non-Goals

**Goals:**

- `camu_admin` opera qualquer cliente pelas telas que já existem (pets, campos personalizados, foto, marca),
  sem vínculo em `camu_nfc_tenant_users`.
- Um único ponto de verdade para "qual cliente estou operando", consumido por todas as páginas e Server
  Actions do dashboard.
- Escopo por cliente garantido também para o admin: nenhuma tela mistura dados de clientes diferentes.
- Escrita cross-tenant deixa trilha: quem, em qual cliente, o que.
- Zero mudança de comportamento para `client_admin`, `client_member` e visitante anônimo.

**Non-Goals:**

- Impersonação de usuário (assumir a identidade de um usuário do cliente no Auth). O admin age como ele
  mesmo, com o papel de plataforma.
- Múltiplos tenants por usuário de cliente. O vínculo continua sendo de exatamente um tenant.
- Telas de pet dentro da área `/admin` (`/admin/tenants/[id]/pets/...`). Ver decisão D1.
- Papéis novos, granularidade por permissão ou UI de gestão de `camu_nfc_platform_admins`.
- Uso do log de auditoria como tela: por ora ele é gravado e consultável por SQL, sem interface.

## Decisions

### D1 — Cliente ativo no dashboard, em vez de telas de pet dentro de `/admin`

O admin escolhe um **cliente ativo** e usa `/app` normalmente. Todas as telas, formulários e Server Actions
são reaproveitados sem alteração de estrutura.

Alternativa considerada: criar `/admin/tenants/[id]/pets/new` e `/admin/tenants/[id]/pets/[petId]`. Rejeitada
porque duplicaria a lista, o wrapper do `PetForm`, o editor de campos e as duas Server Actions, e as duas
cópias divergiriam na primeira mudança de formulário. Além disso, "acesso a tudo" inclui a tela de marca, que
teria de ser duplicada também.

Custo aceito: `/app` deixa de significar "meu tenant" e passa a significar "o tenant em contexto".

### D2 — Cliente ativo em cookie, não na URL

A escolha vai para um cookie `camu_nfc_admin_tenant` (`httpOnly`, `sameSite=lax`, `path=/`, sem `maxAge` —
expira com a sessão do navegador), gravado por uma Server Action `setActiveTenant`.

Alternativa considerada: prefixo de rota (`/app/t/[tenantId]/...`). Rejeitada porque mudaria todas as URLs do
dashboard para todos os papéis, ou exigiria duas árvores de rotas.

O cookie **não é fronteira de autorização** e por isso não precisa ser assinado: ele apenas escolhe entre
tenants que o `camu_admin` já pode ler e gravar por RLS. Um cookie forjado por um usuário de cliente não
concede nada — as policies continuam restringindo o resultado ao tenant dele. Consequência prática: o valor
do cookie é sempre validado contra `camu_nfc_tenants` antes do uso, e descartado se não resolver.

### D3 — Um só guard: `requireTenantContext` resolve o tenant ativo

`requireTenantContext` continua sendo o único portão do dashboard, agora com dois caminhos:

- usuário com vínculo → tenant e papel do vínculo (comportamento atual, inalterado);
- `camu_admin` sem vínculo → tenant lido do cookie e validado; sem cookie válido, `redirect('/app/clientes')`.

O tipo de retorno passa a ser `tenant: Tenant` com `role: TenantRole | null`, mantendo `isPlatformAdmin`.
`role` nulo com `isPlatformAdmin` verdadeiro é o estado "Camu operando um cliente" — preferido a sintetizar
um `role: 'client_admin'` falso, que mentiria sobre o vínculo no banco e vazaria para rótulos de UI.

`canEditBranding` passa a receber o contexto (`{ role, isPlatformAdmin }`) em vez de só o papel, ficando
`isPlatformAdmin || role === 'client_admin'`. São 2 call sites (`settings/page.tsx`, `settings/actions.ts`).

Um `camu_admin` **que também tem vínculo** com um tenant segue o primeiro caminho por padrão, mas o seletor
continua disponível para trocar de cliente — o vínculo é só o valor inicial.

### D4 — Escopo explícito por `tenant_id` nas queries do dashboard

Todas as leituras do dashboard passam a filtrar `.eq('tenant_id', tenant.id)`:
lista de pets (`app/(dash)/app/page.tsx`), pet por id (`app/(dash)/app/pets/[id]/page.tsx`) e a leitura de
pets em `saveBranding` (que já filtra).

Para usuários de cliente o filtro é redundante — a policy já garante o mesmo recorte — e é justamente essa
redundância que torna o código uniforme: uma única query serve os dois papéis. Para o admin, é o filtro que
produz o 404 de pet fora do cliente ativo exigido pelos specs.

O comentário em `page.tsx` que hoje diz "sem filtro por tenant_id: as policies já restringem" precisa ser
atualizado, porque a premissa muda para o papel de plataforma.

### D5 — RLS: estender as policies que faltaram, no mesmo padrão das existentes

Nova migration `20260724000700_admin_write.sql`:

- `camu_nfc_pet_fields_write_member`: recriada com `or camu_nfc_is_platform_admin()` nos dois lados
  (`using` e `with check`), espelhando o que `camu_nfc_pets_write_member` já faz.
- as quatro policies de `storage.objects` do bucket `pet-photos`: a comparação com
  `camu_nfc_current_tenant_id()` ganha uma alternativa para platform admin. A alternativa **não** é um
  `or camu_nfc_is_platform_admin()` solto: exige que a primeira pasta do caminho seja o id de um tenant
  existente, para que o admin não possa criar caminhos órfãos no bucket.

  ```sql
  (storage.foldername(name))[1] = camu_nfc_current_tenant_id()::text
  or (
    camu_nfc_is_platform_admin()
    and exists (
      select 1 from camu_nfc_tenants t
      where t.id::text = (storage.foldername(name))[1]
    )
  )
  ```

Alternativa considerada para os campos personalizados: uma função `SECURITY DEFINER` que grava os campos
checando o papel por dentro. Rejeitada — sairia do padrão do projeto (policies como fronteira) e criaria um
caminho de escrita que os testes de RLS não cobrem.

`camu_nfc_tenants_guard` **não** precisa mudar: ele já retorna cedo para `camu_nfc_is_platform_admin()`, e a
checagem de `client_member` usa `camu_nfc_current_role()`, nulo para o admin. Slug e status seguem barrados
para quem não é admin, e a tela de marca continua gravando apenas colunas de branding.

### D6 — Auditoria gravada pela aplicação, não por trigger

Tabela `camu_nfc_admin_audit`: `id`, `actor_id` (default `auth.uid()`), `tenant_id`, `entity`
(`pet` | `pet_field` | `tenant`), `entity_id text null`, `action` (`create` | `update` | `delete`),
`created_at`. RLS: `insert` apenas com `camu_nfc_is_platform_admin() and actor_id = auth.uid()`; `select`
apenas para platform admin; nenhuma policy de `update` ou `delete` — registro de auditoria não se edita.
`entity_id` é texto e sem FK, para que o registro sobreviva à exclusão do pet.

A gravação sai das Server Actions (`savePet`, `deletePet`, `saveBranding`), condicionada a
`isPlatformAdmin`, por um helper `lib/audit.ts`. Alternativa considerada: trigger em `camu_nfc_pets` e
`camu_nfc_pet_fields`. Rejeitada por ora — o trigger registraria também as escritas do próprio cliente
(ruído) e não distingue a origem; e uma falha no trigger aborta a escrita do usuário.

Trade-off explícito: uma escrita feita pelo admin fora do dashboard (SQL direto, API de dados) não é
registrada. Isso é aceitável porque a trilha existe para dar rastreabilidade ao **suporte pela interface**,
não para conter um admin hostil — que, sendo superadmin do projeto Supabase, não é contido por nada dentro
do produto.

**Este guardrail não foi pedido no enunciado**; ele entra porque o escopo do admin deixa de ser garantido
pelo banco e passa a depender da aplicação (D4). É o último grupo de tarefas e pode ser cortado sem afetar o
restante da change.

### D7 — Seletor como formulário, sem JavaScript novo

O cabeçalho do dashboard renderiza, só quando `isPlatformAdmin`, um `<form>` com `<select>` dos clientes e um
botão "Trocar", apontando para `setActiveTenant`. Nenhum client component novo: o padrão do projeto para
mutação é Server Action com formulário, e um `<select>` com `onChange` exigiria um componente cliente só para
economizar um clique.

`/app/clientes` é a tela de escolha para o admin sem cliente ativo — mesma lista, layout de página cheia. O
caminho fica sob `/app`, portanto não colide com os slugs reservados na raiz do domínio.

`/app/sem-acesso` continua existindo para o usuário autenticado sem vínculo e sem papel de plataforma.

### D8 — Login e navegação entre as duas áreas

`signIn` continua mandando o admin para `/admin` (a área da Camu segue sendo a porta de entrada dele). O que
muda é o caminho de ida e volta: a página do cliente em `/admin/tenants/[id]` ganha "Gerenciar pets" (Server
Action que grava o cookie e redireciona para `/app`), e o cabeçalho do dashboard já tem o link "Camu" para o
retorno. Trocar de cliente no dashboard não afeta a área `/admin`, que sempre escopa pelo `[id]` da rota.

## Risks / Trade-offs

- **O escopo do dashboard passa a depender da aplicação para o admin** → o filtro por `tenant_id` fica em
  todas as queries do dashboard (D4), coberto por testes de integração que verificam que a lista e a busca de
  um cliente ativo não retornam pets de outro; e a escrita fica auditada (D6).
- **Cookie apontando para um cliente suspenso ou excluído** → o valor é validado contra `camu_nfc_tenants` em
  cada resolução; não resolvendo, o cookie é descartado e o admin volta a `/app/clientes`. Cliente suspenso
  continua operável no dashboard de propósito — é o estado em que a Camu mais precisa mexer nos dados.
- **Admin edita o cliente errado por esquecer qual está ativo** → o nome do cliente ativo aparece em destaque
  no cabeçalho, junto ao seletor, e a tela de escolha é obrigatória na primeira entrada.
- **Policy de Storage mais permissiva** → o admin escreve em qualquer pasta de tenant, mas apenas em pastas
  que correspondem a um tenant existente, e o bucket mantém o limite de 5 MB e a lista de MIME types.
- **Testes de RLS ficam mais longos** → a suíte passa a precisar de um usuário `camu_admin` sem vínculo e de
  dois tenants; o custo é pago uma vez nas fixtures.
- **Auditoria sem tela** → registro consultável só por SQL. Aceito nesta change; uma tela em `/admin` é
  trabalho futuro se o volume justificar.

## Migration Plan

1. Aplicar `20260724000700_admin_write.sql` (policies de `pet_fields`, policies de Storage recriadas, tabela
   de auditoria com RLS). Migration idempotente no estilo do projeto: `drop policy if exists` antes de
   recriar.
2. Deploy da aplicação. Os dois passos são independentes na prática — a migration sozinha não muda nada para
   usuários de cliente, e a aplicação sem a migration apenas mantém o admin sem conseguir salvar campos e
   fotos (o estado de hoje).
3. Verificação manual: admin escolhe um cliente, cadastra um pet com foto e campo personalizado, publica,
   abre a URL pública, troca de cliente e confere que a lista muda.
4. Rollback: reverter o deploy da aplicação; as policies novas podem permanecer sem efeito colateral, já que
   ninguém sem `camu_nfc_platform_admins` ganha alcance com elas. Para reverter o banco, recriar as policies
   originais das duas migrations e dropar `camu_nfc_admin_audit`.

## Open Questions

- O cliente ativo deve expirar junto com a sessão do navegador (decisão atual) ou persistir por N dias para
  quem dá suporte ao mesmo cliente por vários dias?
- Vale mostrar na tela de escolha a contagem de pets por cliente, como em `/admin`, ou basta nome e slug?
- A auditoria deve registrar também o diff dos campos alterados, ou o par entidade/ação é suficiente para o
  uso pretendido (rastrear quem mexeu)?
