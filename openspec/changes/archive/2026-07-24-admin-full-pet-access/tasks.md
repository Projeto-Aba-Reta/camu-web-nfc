## 1. Banco: escrita do camu_admin

- [x] 1.1 Criar `supabase/migrations/20260724000700_admin_write.sql` com `drop policy if exists` antes de cada recriação, no estilo comentado das migrations existentes
- [x] 1.2 Recriar `camu_nfc_pet_fields_write_member` com `or camu_nfc_is_platform_admin()` no `using` e no `with check`, espelhando `camu_nfc_pets_write_member`
- [x] 1.3 Recriar as policies `camu_nfc_pet_photos_insert`, `_update` e `_delete` de `storage.objects` aceitando o platform admin apenas quando a primeira pasta do caminho for o id de um tenant existente (D5)
- [ ] 1.4 Aplicar a migration no Supabase local/remoto e confirmar por SQL que um `camu_admin` sem vínculo insere em `camu_nfc_pet_fields` de um pet de qualquer tenant

## 2. Contexto do cliente ativo

- [x] 2.1 Criar `lib/active-tenant.ts` com o nome do cookie (`camu_nfc_admin_tenant`), leitura, gravação (`httpOnly`, `sameSite=lax`, `path=/`, sem `maxAge`) e limpeza
- [x] 2.2 Adicionar a resolução do tenant ativo: ler o cookie, validar o id contra `camu_nfc_tenants` e descartar silenciosamente quando não resolver
- [x] 2.3 Alterar `requireTenantContext` em `lib/auth.ts` para o caminho do platform admin: tenant vindo do cookie válido; sem cookie válido, `redirect('/app/clientes')`. Manter intacto o caminho do usuário com vínculo e o `redirect('/app/sem-acesso')`
- [x] 2.4 Ajustar o tipo de retorno de `requireTenantContext` para `tenant: Tenant` com `role: TenantRole | null` e `isPlatformAdmin`, e corrigir os 6 call sites
- [x] 2.5 Trocar a assinatura de `canEditBranding` para receber `{ role, isPlatformAdmin }` e retornar `isPlatformAdmin || role === 'client_admin'`; atualizar `settings/page.tsx` e `settings/actions.ts`
- [x] 2.6 Criar a Server Action `setActiveTenant` (grava o cookie após checar `requirePlatformAdmin` e a existência do tenant, e redireciona para o destino informado, com validação de caminho interno como em `safeNext`)

## 3. Telas do dashboard

- [x] 3.1 Criar `app/(dash)/app/clientes/page.tsx`: tela de escolha de cliente para `camu_admin`, listando nome e slug com o formulário que chama `setActiveTenant`
- [x] 3.2 Adicionar ao cabeçalho de `app/(dash)/app/layout.tsx`, somente quando `isPlatformAdmin`, o formulário com `<select>` de clientes e botão "Trocar", mostrando o cliente ativo em destaque
- [x] 3.3 Ajustar o rótulo do papel no cabeçalho para o caso `role` nulo com `isPlatformAdmin` (ex.: "Camu — suporte"), sem inventar um papel de vínculo
- [x] 3.4 Adicionar `.eq('tenant_id', tenant.id)` na lista de pets em `app/(dash)/app/page.tsx` e atualizar o comentário que afirma que o filtro é dispensável
- [x] 3.5 Adicionar `.eq('tenant_id', tenant.id)` na leitura do pet em `app/(dash)/app/pets/[id]/page.tsx`, garantindo 404 para pet fora do cliente ativo
- [x] 3.6 Adicionar em `app/(admin)/admin/tenants/[id]/page.tsx` o botão "Gerenciar pets" que chama `setActiveTenant` com o tenant da rota e destino `/app`

## 4. Server Actions de escrita

- [x] 4.1 Confirmar que `savePet` e `deletePet` operam sobre o tenant ativo (o `tenant` já vem do guard) e que o upload usa `tenant.id` do contexto — ajustar o que depender de vínculo
- [x] 4.2 Restringir as leituras de verificação em `savePet` e `deletePet` (`select` do pet salvo/excluído) ao `tenant_id` do contexto, para que um id de outro cliente não seja alcançado pela action
- [x] 4.3 Verificar que `saveBranding` grava apenas colunas de branding e passa pelo `canEditBranding` novo, mantendo slug e status fora da tela de marca

## 5. Testes

- [x] 5.1 Estender `tests/integration/fixtures.ts` com o cenário de dois tenants mais o `camu_admin` sem vínculo (reaproveitando `createPlatformAdminFixture`)
- [x] 5.2 Em `tests/integration/rls.test.ts`, cobrir a escrita do `camu_admin`: pet, campos personalizados (inserir, atualizar, remover) e upload no bucket sob o caminho do tenant
- [x] 5.3 Cobrir que o isolamento entre tenants continua valendo para usuários de cliente: leitura, escrita de pet, escrita de campo personalizado e upload cruzado seguem negados
- [x] 5.4 Cobrir que o upload do `camu_admin` em uma pasta que não corresponde a nenhum tenant é recusado pelo Storage
- [x] 5.5 Testar a resolução do tenant ativo: cookie ausente, cookie apontando para tenant inexistente e cookie válido; e que usuário com vínculo ignora o cookie
- [x] 5.6 Testar o escopo explícito: a lista e a busca do dashboard com um cliente ativo não retornam pets de outro cliente, e a edição de pet fora do cliente ativo responde 404

## 6. Auditoria (guardrail — pode ser cortado sem afetar 1–5)

- [x] 6.1 Adicionar à migration a tabela `camu_nfc_admin_audit` (`actor_id` default `auth.uid()`, `tenant_id`, `entity`, `entity_id text`, `action`, `created_at`) com RLS habilitada
- [x] 6.2 Criar as policies: `insert` só com `camu_nfc_is_platform_admin() and actor_id = auth.uid()`, `select` só para platform admin, nenhuma de `update`/`delete`
- [x] 6.3 Criar `lib/audit.ts` com o helper de gravação que falha silenciosamente sem abortar a operação do usuário
- [x] 6.4 Chamar o helper em `savePet` (criação e atualização), `deletePet` e `saveBranding`, apenas quando `isPlatformAdmin`
- [x] 6.5 Testar que a escrita do admin gera registro, que a escrita de um `client_admin` não gera, e que um usuário de cliente não lê a tabela

## 7. Fechamento

- [ ] 7.1 Rodar `npm run lint` e a suíte de testes (unit e integration) e corrigir o que aparecer
- [ ] 7.2 Verificação manual do fluxo completo: admin escolhe cliente, cadastra pet com foto e campo personalizado, publica, abre a URL pública, troca de cliente e confere que a lista muda
- [x] 7.3 Atualizar `docs/` com o fluxo de suporte da Camu pelo dashboard (escolha e troca de cliente ativo)
