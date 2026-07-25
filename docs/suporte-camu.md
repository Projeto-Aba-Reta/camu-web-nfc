# Suporte da Camu pelo dashboard

Um `camu_admin` opera os dados de qualquer cliente pelas mesmas telas que o
petshop usa. Não existe impersonação: ele age como ele mesmo, com o papel de
plataforma, e escolhe qual cliente está operando.

## Cliente ativo

O dashboard `/app` funciona no contexto de um **cliente ativo**:

- usuário de petshop → o cliente vem do vínculo em `camu_nfc_tenant_users`, e não
  há nada a escolher;
- `camu_admin` → o cliente vem de uma escolha guardada em cookie
  (`camu_nfc_admin_tenant`), que expira ao fechar o navegador.

Sem cliente ativo escolhido, `/app` leva para `/app/clientes`. Nenhuma tela de pet
renderiza antes da escolha.

O cookie não é fronteira de autorização e por isso não é assinado: ele apenas
escolhe entre clientes que o platform admin já pode ler e gravar por RLS. Um
cookie forjado por um usuário de petshop não concede nada — as policies continuam
entregando só o tenant do vínculo dele. O valor é validado contra
`camu_nfc_tenants` em cada requisição e descartado quando não resolve.

## Fluxo

1. Entre em `/admin` e abra o cliente.
2. Acione **Gerenciar pets** — isso define o cliente ativo e abre o dashboard já
   no contexto certo.
3. Cadastre ou edite pets, campos personalizados, fotos e a marca do cliente,
   exatamente como o petshop faria.
4. Para trocar de cliente, use o seletor no cabeçalho do dashboard. A troca volta
   para a lista de pets: manter a rota atual levaria a um pet do cliente
   anterior, ou seja, a um 404.
5. O link **Camu** no cabeçalho volta para a área administrativa. O cliente ativo
   é preservado.

Um cliente suspenso continua operável pelo dashboard, de propósito — é o estado em
que mais se precisa corrigir dados. As páginas públicas dele seguem em 404.

## O que fica registrado

Toda escrita feita por um `camu_admin` pelo dashboard gera uma linha em
`camu_nfc_admin_audit`: quem fez, em qual cliente, qual entidade e qual ação. Não
há tela para isso; consulte pelo SQL Editor:

```sql
select a.created_at, u.email, t.name as cliente, a.entity, a.entity_id, a.action
from camu_nfc_admin_audit a
join auth.users u on u.id = a.actor_id
join camu_nfc_tenants t on t.id = a.tenant_id
order by a.created_at desc
limit 50;
```

Escritas de usuários do próprio petshop não entram nessa tabela — ela existe para
rastrear o que a Camu fez em nome de um cliente, não para auditar o cliente.

A trilha cobre o caminho da interface. Uma escrita feita fora dela (SQL direto,
API de dados) não é registrada: quem tem acesso ao projeto Supabase não é contido
por nada dentro do produto.

## Por que o escopo é filtrado na aplicação

As policies dão ao `camu_admin` leitura e escrita em todos os tenants. Por isso as
consultas do dashboard filtram `tenant_id` explicitamente — sem esse filtro, a
lista de pets misturaria clientes. Para um usuário de petshop o filtro é
redundante (a policy já entrega só o tenant dele), e é essa redundância que
permite uma única query servir os dois papéis.
