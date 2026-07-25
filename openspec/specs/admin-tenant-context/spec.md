# admin-tenant-context

## Purpose

Escolha e troca do cliente ativo pelo `camu_admin`, escopo das telas do dashboard
sob esse cliente, e trilha de auditoria das escritas feitas pela Camu em nome de
um cliente. É o que permite à Camu dar suporte pelas mesmas telas que o petshop
usa, sem impersonar usuário e sem criar vínculo temporário.

## Requirements

### Requirement: Cliente ativo do camu_admin

Um `camu_admin` SHALL escolher um cliente ativo para operar o dashboard, e essa escolha SHALL persistir
entre requisições e navegações até ser trocada ou a sessão terminar. Usuários com papel `client_admin` ou
`client_member` SHALL continuar tendo o tenant determinado pelo próprio vínculo, sem cliente ativo e sem
seletor.

#### Scenario: Escolha do cliente ativo

- **WHEN** um `camu_admin` sem cliente ativo acessa o dashboard
- **THEN** ele vê a tela de escolha de cliente com os clientes cadastrados, e nenhuma tela de pet é
  renderizada antes da escolha

#### Scenario: Cliente ativo persiste na navegação

- **WHEN** um `camu_admin` escolhe o cliente "Petshop Amigo" e navega entre a lista de pets, a edição de um
  pet e a tela de marca
- **THEN** todas as telas continuam no contexto de "Petshop Amigo", sem pedir a escolha novamente

#### Scenario: Troca de cliente ativo

- **WHEN** um `camu_admin` no cliente "Petshop Amigo" seleciona "Pet Vida" no seletor do cabeçalho
- **THEN** o dashboard recarrega no contexto de "Pet Vida" e a lista de pets passa a mostrar apenas os pets
  desse cliente

#### Scenario: Usuário de cliente não tem seletor

- **WHEN** um `client_admin` acessa o dashboard
- **THEN** o cabeçalho exibe o nome do próprio cliente sem seletor, e nenhuma escolha de cliente é pedida

#### Scenario: Cliente ativo apontando para cliente inexistente

- **WHEN** o cliente ativo guardado se refere a um cliente que foi excluído
- **THEN** a escolha é descartada e o `camu_admin` volta para a tela de escolha de cliente, sem erro de
  aplicação

### Requirement: Escopo das telas do dashboard pelo cliente ativo

As telas do dashboard SHALL exibir e gravar exclusivamente dados do cliente em contexto, e para um
`camu_admin` — que tem leitura sobre todos os tenants — o escopo SHALL ser aplicado explicitamente na
consulta, nunca dependendo apenas do resultado das policies.

#### Scenario: Lista de pets não mistura clientes

- **WHEN** um `camu_admin` com o cliente ativo "Petshop Amigo" abre a lista de pets
- **THEN** apenas pets de "Petshop Amigo" são listados, mesmo existindo pets de outros clientes visíveis
  para o seu papel

#### Scenario: Busca não atravessa clientes

- **WHEN** um `camu_admin` no cliente "Petshop Amigo" busca por um nome que também existe em outro cliente
- **THEN** somente os pets de "Petshop Amigo" aparecem no resultado

#### Scenario: Edição de pet fora do cliente ativo

- **WHEN** um `camu_admin` no cliente "Petshop Amigo" abre a URL de edição de um pet de "Pet Vida"
- **THEN** a tela responde 404, e o pet só fica editável depois de trocar o cliente ativo para "Pet Vida"

#### Scenario: Pet criado no cliente ativo

- **WHEN** um `camu_admin` com o cliente ativo "Petshop Amigo" cadastra um pet
- **THEN** o pet é gravado em "Petshop Amigo" e recebe um código público único dentro desse cliente

### Requirement: Atalho da área da Camu para o dashboard do cliente

A página de um cliente na área da Camu SHALL oferecer um atalho que define aquele cliente como ativo e
abre o dashboard já no contexto correto.

#### Scenario: Atalho define o cliente ativo

- **WHEN** um `camu_admin` na página de "Petshop Amigo" em `/admin` aciona "Gerenciar pets"
- **THEN** ele é levado à lista de pets do dashboard já no contexto de "Petshop Amigo", sem passar pela
  tela de escolha

#### Scenario: Retorno à área da Camu

- **WHEN** um `camu_admin` está no dashboard operando um cliente
- **THEN** o cabeçalho oferece o caminho de volta para a área da Camu, e o cliente ativo é preservado

### Requirement: Auditoria das escritas feitas pela Camu

Toda escrita em dados de um cliente executada por um `camu_admin` pelo dashboard SHALL ser registrada com
o autor, o cliente, a entidade afetada e a ação, e esse registro SHALL ser legível apenas por
`camu_admin`.

#### Scenario: Registro de edição de pet

- **WHEN** um `camu_admin` salva alterações em um pet de "Petshop Amigo"
- **THEN** um registro de auditoria é gravado com o usuário autor, o cliente, o identificador do pet e a
  ação de atualização

#### Scenario: Registro de exclusão de pet

- **WHEN** um `camu_admin` exclui um pet
- **THEN** o registro de auditoria da exclusão permanece mesmo após o pet deixar de existir

#### Scenario: Escrita de usuário do tenant não gera registro

- **WHEN** um `client_admin` salva alterações em um pet do próprio cliente
- **THEN** nenhum registro de auditoria de ação da Camu é criado

#### Scenario: Auditoria não é legível por usuário de cliente

- **WHEN** um `client_admin` ou `client_member` tenta ler os registros de auditoria
- **THEN** o banco nega o acesso e retorna conjunto vazio
