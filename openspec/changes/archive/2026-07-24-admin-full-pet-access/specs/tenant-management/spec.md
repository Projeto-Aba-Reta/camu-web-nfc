## MODIFIED Requirements

### Requirement: Branding do cliente

Um `client_admin` SHALL poder configurar o branding do próprio tenant — logo, cor primária e links de
contato (WhatsApp, Instagram, site) — e um `camu_admin` SHALL poder configurar o branding de qualquer
cliente, no contexto do cliente ativo. Esse branding SHALL ser aplicado a todas as páginas públicas do
tenant.

#### Scenario: Atualização de branding reflete nas páginas públicas

- **WHEN** um `client_admin` salva um novo logo e cor primária
- **THEN** todas as páginas públicas dos pets daquele tenant passam a exibir o novo logo e a nova cor

#### Scenario: Branding não preenchido usa padrão da Camu

- **WHEN** um tenant não possui logo nem cor primária configurados
- **THEN** a página pública é renderizada com a identidade visual padrão da Camu, sem espaços vazios ou quebras

#### Scenario: Cor primária inválida é rejeitada

- **WHEN** o valor informado para cor primária não é um hexadecimal válido (`#RRGGBB`)
- **THEN** o formulário é rejeitado com mensagem de validação e o branding anterior é mantido

#### Scenario: Branding editado por camu_admin

- **WHEN** um `camu_admin` com o cliente ativo "Petshop Amigo" salva o logo, a cor primária e os links de
  contato desse cliente
- **THEN** a gravação é aceita, as páginas públicas de "Petshop Amigo" refletem o novo branding e a
  alteração fica registrada na auditoria de ações da Camu

#### Scenario: camu_admin não altera slug nem status pela tela de marca

- **WHEN** um `camu_admin` salva a tela de marca de um cliente
- **THEN** apenas os campos de branding são gravados, e slug e status continuam sendo alterados somente
  pelas telas da área da Camu
