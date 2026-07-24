# auth-access-control

## Purpose

Autenticação do dashboard, papéis (`camu_admin`, `client_admin`, `client_member`)
e isolamento de dados entre tenants garantido no banco por Row Level Security —
incluindo o que o acesso anônimo pode enxergar.

## Requirements

### Requirement: Autenticação por e-mail e senha

A plataforma SHALL autenticar usuários do dashboard por e-mail e senha, e as rotas do dashboard e da área
administrativa SHALL exigir sessão válida.

#### Scenario: Login com credenciais válidas

- **WHEN** um usuário vinculado a um tenant informa e-mail e senha corretos
- **THEN** a sessão é criada e o usuário é redirecionado para o dashboard do seu tenant

#### Scenario: Credenciais inválidas

- **WHEN** o usuário informa senha incorreta
- **THEN** o login é recusado com mensagem genérica, sem revelar se o e-mail existe

#### Scenario: Acesso sem sessão

- **WHEN** um visitante sem sessão acessa uma rota do dashboard
- **THEN** ele é redirecionado para a tela de login e, após autenticar, retorna à rota solicitada

#### Scenario: Logout

- **WHEN** o usuário faz logout
- **THEN** a sessão é encerrada e as rotas do dashboard voltam a exigir login

### Requirement: Papéis de acesso

O sistema SHALL suportar os papéis `camu_admin`, `client_admin` e `client_member`, com escopos distintos
de leitura e escrita.

#### Scenario: camu_admin acessa a área administrativa

- **WHEN** um usuário com papel `camu_admin` acessa a área administrativa
- **THEN** ele consegue listar e gerenciar todos os tenants e lotes de tags

#### Scenario: Usuário de cliente não acessa a área administrativa

- **WHEN** um `client_admin` ou `client_member` acessa a rota da área administrativa
- **THEN** o acesso é negado e ele é redirecionado para o dashboard do próprio tenant

#### Scenario: client_member tem escrita limitada

- **WHEN** um `client_member` edita um pet do próprio tenant
- **THEN** a edição é permitida, mas alterações de branding e gestão de usuários do tenant são negadas

### Requirement: Isolamento entre tenants

O isolamento de dados entre tenants SHALL ser garantido no banco por Row Level Security, de modo que uma
requisição autenticada nunca leia ou grave registros de outro tenant, mesmo se a verificação da interface
for contornada.

#### Scenario: Leitura cruzada bloqueada no banco

- **WHEN** uma consulta autenticada como usuário do tenant A tenta ler pets do tenant B diretamente pela API de dados
- **THEN** o banco retorna conjunto vazio, sem depender de filtro aplicado pela aplicação

#### Scenario: Escrita cruzada bloqueada no banco

- **WHEN** um usuário do tenant A tenta atualizar um pet cujo identificador pertence ao tenant B
- **THEN** a operação é rejeitada pelo banco e nenhum dado do tenant B é alterado

#### Scenario: Acesso direto por URL a pet de outro tenant

- **WHEN** um usuário do tenant A abre a URL de edição de um pet do tenant B
- **THEN** a tela responde 404, sem revelar a existência do registro

### Requirement: Leitura pública restrita

O acesso anônimo SHALL enxergar apenas os dados necessários para a página pública: pets publicados de
tenants ativos, seus campos marcados como públicos e o branding do tenant.

#### Scenario: Anônimo não lê pets em rascunho

- **WHEN** uma requisição anônima tenta ler pets não publicados
- **THEN** o banco retorna conjunto vazio

#### Scenario: Anônimo não lê campos privados

- **WHEN** uma requisição anônima consulta os campos personalizados de um pet publicado
- **THEN** apenas os campos marcados como públicos são retornados

#### Scenario: Anônimo não lê tabelas de gestão

- **WHEN** uma requisição anônima tenta ler usuários de tenant ou lotes de tags
- **THEN** o acesso é negado
