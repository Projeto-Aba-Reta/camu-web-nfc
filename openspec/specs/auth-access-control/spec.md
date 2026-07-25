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
de leitura e escrita. O papel `camu_admin` SHALL ter acesso total à plataforma: além de gerenciar tenants,
tags e vínculos, SHALL poder ler e gravar os dados de qualquer cliente — pets, campos personalizados,
fotos e branding — pelas mesmas telas usadas por um `client_admin`. O acesso ao dashboard SHALL NOT exigir
vínculo com tenant para esse papel.

#### Scenario: camu_admin acessa a área administrativa

- **WHEN** um usuário com papel `camu_admin` acessa a área administrativa
- **THEN** ele consegue listar e gerenciar todos os tenants e lotes de tags

#### Scenario: Usuário de cliente não acessa a área administrativa

- **WHEN** um `client_admin` ou `client_member` acessa a rota da área administrativa
- **THEN** o acesso é negado e ele é redirecionado para o dashboard do próprio tenant

#### Scenario: client_member tem escrita limitada

- **WHEN** um `client_member` edita um pet do próprio tenant
- **THEN** a edição é permitida, mas alterações de branding e gestão de usuários do tenant são negadas

#### Scenario: camu_admin sem vínculo opera o dashboard

- **WHEN** um `camu_admin` que não está vinculado a nenhum tenant acessa o dashboard
- **THEN** ele escolhe um cliente para operar e passa a usar as telas de pets e de marca desse cliente, em
  vez de ser redirecionado para fora do dashboard

#### Scenario: camu_admin grava dados de um cliente

- **WHEN** um `camu_admin` cadastra um pet, edita seus campos personalizados, envia uma foto e salva o
  branding de um cliente ao qual não está vinculado
- **THEN** todas as operações são aceitas pelo banco e pelo Storage

### Requirement: Isolamento entre tenants

O isolamento de dados entre tenants SHALL ser garantido no banco por Row Level Security, de modo que uma
requisição autenticada como usuário de um tenant nunca leia ou grave registros de outro tenant, mesmo se a
verificação da interface for contornada. A única exceção SHALL ser o papel `camu_admin`, cujo alcance
sobre todos os tenants é intencional; para esse papel, o escopo por cliente SHALL ser aplicado pela
aplicação a partir do cliente ativo, e a escrita SHALL deixar trilha de auditoria.

#### Scenario: Leitura cruzada bloqueada no banco

- **WHEN** uma consulta autenticada como usuário do tenant A tenta ler pets do tenant B diretamente pela API de dados
- **THEN** o banco retorna conjunto vazio, sem depender de filtro aplicado pela aplicação

#### Scenario: Escrita cruzada bloqueada no banco

- **WHEN** um usuário do tenant A tenta atualizar um pet cujo identificador pertence ao tenant B
- **THEN** a operação é rejeitada pelo banco e nenhum dado do tenant B é alterado

#### Scenario: Escrita cruzada de campos personalizados bloqueada no banco

- **WHEN** um usuário do tenant A tenta gravar um campo personalizado de um pet do tenant B
- **THEN** a operação é rejeitada pelo banco

#### Scenario: Upload cruzado bloqueado no Storage

- **WHEN** um usuário do tenant A tenta enviar um arquivo para o caminho de outro tenant no bucket de imagens
- **THEN** o Storage recusa o upload

#### Scenario: Acesso direto por URL a pet de outro tenant

- **WHEN** um usuário do tenant A abre a URL de edição de um pet do tenant B
- **THEN** a tela responde 404, sem revelar a existência do registro

#### Scenario: camu_admin alcança qualquer tenant, um por vez

- **WHEN** um `camu_admin` opera o dashboard com um cliente ativo
- **THEN** ele lê e grava os dados desse cliente, e os dados dos demais clientes não aparecem nas telas
  enquanto o cliente ativo não for trocado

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
