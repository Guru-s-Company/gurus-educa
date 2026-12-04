# CONTEXTO.md — Guru's Educa

> Documento de referência para agentes de IA que trabalham no projeto Guru's Educa.
>
> **Objetivo:** fornecer contexto sobre a identidade do produto, arquitetura, funcionalidades, identidade visual, padrões de desenvolvimento e regras que devem ser respeitadas durante a implementação de novas funcionalidades ou manutenção do projeto.

---

# 1. Visão geral do projeto

## 1.1. O que é o Guru's Educa?

O **Guru's Educa** é uma plataforma educacional desenvolvida para centralizar a experiência de aprendizagem, comunicação e acompanhamento acadêmico.

O projeto busca oferecer uma experiência digital integrada para estudantes e professores, reunindo recursos como:

- Acompanhamento de aulas e atividades.
- Visualização de cursos e conteúdos.
- Comunidades e comunicação entre participantes.
- Acompanhamento de progresso e conquistas.
- Notificações e avisos.
- Gerenciamento de perfil e configurações pessoais.
- Recursos de acompanhamento de presença e chamadas.

A plataforma deve transmitir uma identidade educacional moderna, acessível e expressiva, evitando interfaces genéricas de sistemas administrativos ou dashboards corporativos convencionais.

## 1.2. Princípios do produto

Ao implementar funcionalidades, considere os seguintes princípios:

1. **Clareza:** o usuário deve compreender rapidamente o que está acontecendo e quais ações estão disponíveis.
2. **Consistência:** todas as funcionalidades devem parecer partes do mesmo produto.
3. **Acessibilidade:** a interface deve ser utilizável por diferentes pessoas, dispositivos e formas de interação.
4. **Hierarquia visual:** informações importantes devem receber destaque proporcional à sua relevância.
5. **Feedback:** toda interação relevante deve comunicar seu resultado.
6. **Preparação para expansão:** o frontend deve estar organizado para receber novas funcionalidades e integração com o backend.
7. **Experiência educacional:** a interface deve valorizar o aprendizado, a participação e o acompanhamento do estudante.

## 1.3. Público e perfis de usuário

O sistema contempla diferentes papéis, especialmente:

- **STUDENT:** estudante.
- **TEACHER:** professor.
- **ADMIN:** administrador.

Não presuma que todos os usuários possuem as mesmas permissões ou precisam visualizar as mesmas ações.

Respeite as responsabilidades e permissões já estabelecidas pelo projeto. Não implemente controles de acesso apenas ocultando elementos visuais quando a operação exigir validação no backend.

---

# 2. Estrutura técnica do repositório

## 2.1. Organização geral

O repositório é um monorepo organizado em aplicações independentes:

```text
gurus-educa/
├── apps/
│   ├── web/
│   │   └── Aplicação frontend
│   │
│   └── api/
│       └── Aplicação backend
│
├── package.json
├── README.md
└── CONTEXTO.md
```

A raiz do projeto concentra os comandos e configurações compartilhadas.

### Regra de escopo

Sempre respeite o escopo explicitamente solicitado pelo responsável pelo projeto.

Quando a tarefa determinar atuação exclusivamente em `apps/web`, por exemplo:

- Não modifique `apps/api`.
- Não altere schemas do Prisma.
- Não crie endpoints.
- Não modifique contratos do backend.
- Não altere configurações globais do monorepo sem necessidade.
- Não tente resolver problemas de backend por meio de alterações fora do escopo.

A existência de uma necessidade futura não autoriza alterações fora do escopo definido.

---

# 3. Frontend — arquitetura e tecnologias

## 3.1. Stack tecnológica

O frontend está localizado em `apps/web` e utiliza:

- React 19.
- JavaScript com JSX.
- Vite.
- React Router DOM.
- CSS moderno com CSS Nesting.
- Tailwind CSS 4 instalado no projeto.
- Lucide React.
- Coleção própria de ícones.
- Context API e hooks do React para gerenciamento de estado compartilhado.

Não introduza outra tecnologia ou biblioteca sem necessidade concreta.

A instalação de dependências deve ser justificada pelo benefício real que oferece ao projeto.

## 3.2. Estrutura de diretórios

A arquitetura frontend segue uma organização orientada a funcionalidades (*feature-based architecture*).

Estrutura conceitual:

```text
apps/web/
└── src/
    ├── app/
    │   ├── components/
    │   │   ├── layout/
    │   │   └── ui/
    │   ├── providers/
    │   ├── App.jsx
    │   └── routes.jsx
    │
    ├── features/
    │   ├── achievements/
    │   ├── activities/
    │   ├── auth/
    │   ├── community/
    │   ├── courses/
    │   ├── home/
    │   ├── lessons/
    │   ├── notices/
    │   ├── profile/
    │   ├── progress/
    │   └── settings/
    │
    ├── lib/
    ├── services/
    │   └── api/
    │       └── client.js
    │
    └── index.css
```

A estrutura acima representa a organização identificada na análise do projeto. Antes de criar arquivos ou diretórios, consulte a estrutura atual para evitar duplicações.

## 3.3. Responsabilidade de cada camada

### `app/`

Contém a estrutura central da aplicação:

- Configuração de rotas.
- Providers globais.
- Layout compartilhado.
- Componentes transversais.
- Componentes de interface realmente reutilizáveis.

### `features/`

Cada funcionalidade deve concentrar seus próprios componentes, hooks, serviços, utilitários, mapeadores e dados auxiliares.

Exemplo conceitual:

```text
features/
└── lessons/
    ├── components/
    ├── hooks/
    ├── services/
    ├── mappers/
    ├── mocks/
    └── pages/
```

Nem todas as funcionalidades precisam apresentar exatamente os mesmos diretórios. A estrutura deve refletir as necessidades reais de cada domínio.

### `services/`

Responsável pela comunicação com serviços externos e pela integração com a API.

Não concentre chamadas HTTP diretamente em componentes de apresentação.

### `lib/`

Deve reunir utilitários compartilhados e funcionalidades auxiliares que não pertencem exclusivamente a uma feature.

Evite transformar essa pasta em um depósito de funções sem organização.

---

# 4. Backend — arquitetura e tecnologias

## 4.1. Stack tecnológica

O backend está localizado em `apps/api` e utiliza:

- TypeScript.
- Express 5.
- Prisma 7.
- PostgreSQL.
- Zod para validação.
- Argon2id para hashing de senhas.
- JOSE para autenticação baseada em tokens.
- Armazenamento compatível com S3 para arquivos.

## 4.2. Organização

O backend utiliza uma separação de responsabilidades baseada em:

- Routes.
- Controllers.
- Services.
- Middlewares.
- Validators.
- Lib.

A responsabilidade de cada camada deve permanecer clara.

**Routes:** definem os caminhos e associam as operações aos controllers.

**Controllers:** recebem e interpretam as requisições, coordenando as respostas HTTP.

**Services:** concentram as regras de negócio.

**Middlewares:** tratam responsabilidades transversais, como autenticação e autorização.

**Validators:** validam entradas e dados recebidos.

**Lib:** concentra utilitários compartilhados.

## 4.3. Segurança

A autenticação e a autorização são áreas sensíveis do projeto.

O backend utiliza tokens de acesso e renovação, Argon2id e armazenamento de hashes dos refresh tokens.

Regras obrigatórias:

- Não enfraquecer a autenticação existente.
- Não armazenar senhas em texto puro.
- Não expor tokens ou segredos no frontend.
- Não confiar exclusivamente em permissões controladas pela interface.
- Validar dados recebidos.
- Respeitar os papéis e permissões existentes.
- Não contornar middlewares para fazer uma funcionalidade funcionar.
- Não criar mecanismos paralelos de autenticação.

---

# 5. Identidade visual e direção de design

## 5.1. Conceito visual

O Guru's Educa utiliza uma identidade visual de **neobrutalismo educacional**, combinada com uma estética digital moderna.

A interface não deve parecer um dashboard administrativo genérico.

Os elementos visuais característicos incluem:

- Contornos escuros e bem definidos.
- Sombras sólidas e deslocadas.
- Superfícies de cores predominantemente sólidas.
- Uso expressivo do roxo como identidade principal.
- Verde como cor de destaque complementar.
- Elementos geométricos e decorativos.
- Hierarquia tipográfica evidente.
- Componentes com personalidade visual.
- Microinterações e estados de interação bem definidos.

O design deve ser criativo sem comprometer a legibilidade e a usabilidade.

## 5.2. Referências de linguagem visual

A estética deve manter equilíbrio entre:

**Neobrutalismo:** bordas marcadas, sombras duras, formas expressivas e contraste.

**Design educacional:** organização, clareza, acolhimento e hierarquia de informações.

**Interface digital moderna:** componentes bem definidos, estados interativos, responsividade e consistência.

Não utilize automaticamente tendências visuais genéricas, como excesso de gradientes, glassmorphism indiscriminado, cartões flutuantes sem hierarquia ou elementos decorativos que não tenham relação com a identidade do produto.

## 5.3. Tipografia

A fonte principal identificada no projeto é **Sulphur Point**.

Fontes monoespaçadas podem ser utilizadas em metadados ou informações técnicas quando fizerem sentido.

Respeite a hierarquia existente de títulos, subtítulos, textos auxiliares e metadados.

Não introduza novas famílias tipográficas sem uma justificativa visual ou funcional.

## 5.4. Paleta de cores

Os tokens identificados em `apps/web/src/index.css` incluem:

### Tema claro

| Token / finalidade | Cor |
|---|---|
| Background | `#F5F2FB` |
| Card / superfície | `#FFFFFF` |
| Foreground | `#1A1528` |
| Main / roxo | `#9B83D3` |
| Ring / roxo de destaque | `#6240BF` |
| Verde | `#6BD79B` |
| Danger | `#C62F3A` |
| Warning | `#FFC857` |

### Tema escuro

| Token / finalidade | Cor |
|---|---|
| Background | `#221D33` |
| Background secundário | `#2E2745` |
| Foreground | `#F3EFFB` |
| Main / roxo | `#9B83D3` |
| Ring / roxo de destaque | `#6240BF` |

Os tokens existentes em `index.css` são a referência principal.

A tabela serve como documentação da identidade visual identificada, não como autorização para substituir os tokens existentes ou criar variáveis duplicadas.

Antes de utilizar cores diretamente no CSS, verifique se já existe uma variável apropriada.

## 5.5. Temas

A aplicação possui suporte a tema claro e escuro.

O `ThemeProvider` controla a aplicação do tema por meio da classe `.dark` no elemento `html`, persistindo a preferência em `localStorage`.

Ao desenvolver componentes:

- Garanta legibilidade nos dois temas.
- Não utilize cores fixas que prejudiquem a adaptação ao tema.
- Prefira os tokens globais.
- Verifique bordas, sombras, textos, superfícies e estados interativos nos dois modos.
- Não implemente um mecanismo paralelo de temas.

## 5.6. Sombras e contornos

As sombras sólidas deslocadas e os contornos definidos são elementos importantes da identidade visual.

Não substitua indiscriminadamente as sombras existentes por sombras difusas convencionais.

Ao criar componentes, observe os padrões já utilizados no projeto para:

- Espessura de bordas.
- Raio dos cantos.
- Deslocamento das sombras.
- Contraste entre fundo e superfície.
- Estados de hover, focus e active.

Novas soluções devem parecer parte do mesmo sistema visual.

## 5.7. Elementos decorativos

O uso de formas geométricas, grids, padrões e elementos decorativos é permitido quando contribuir para a identidade visual.

Entretanto:

- Não prejudique a leitura.
- Não esconda informações funcionais.
- Não sobrecarregue áreas com alta densidade de conteúdo.
- Não utilize decoração para compensar falta de hierarquia.
- Não crie elementos que pareçam interativos quando não forem.

---

# 6. Padrões obrigatórios de desenvolvimento frontend

## 6.1. Organização dos componentes

Componentes devem possuir responsabilidades claras.

Priorize:

- Componentes reutilizáveis quando existir reutilização real.
- Componentes específicos para comportamentos exclusivos de uma feature.
- Separação entre apresentação e lógica.
- Props explícitas.
- Composição em vez de componentes excessivamente complexos.

Não crie abstrações genéricas prematuramente.

Também não duplique componentes que já resolvem o mesmo problema em outras áreas do projeto.

Antes de desenvolver um componente, procure soluções existentes.

## 6.2. React

Adote os seguintes princípios:

### Pages

As páginas devem organizar a composição da funcionalidade e conectar seus componentes, hooks e dados.

Evite concentrar toda a lógica de negócio diretamente nas páginas.

### Components

Devem priorizar apresentação e interação.

Componentes de interface não devem conhecer detalhes desnecessários sobre endpoints, autenticação ou infraestrutura.

### Hooks

Devem concentrar lógica reutilizável de estado, efeitos e comportamento da feature.

Respeite as regras dos hooks do React.

### Services

Devem concentrar a comunicação com a API e operações relacionadas à obtenção ou envio de dados.

### Mappers

Devem normalizar e adaptar respostas externas para estruturas adequadas ao frontend.

Não espalhe transformações da API por diversos componentes.

## 6.3. Convenções de nomenclatura

Utilize as seguintes convenções:

| Elemento | Convenção |
|---|---|
| Componentes React | PascalCase |
| Arquivos de componentes | PascalCase quando seguir o padrão existente |
| Hooks | Prefixo `use` |
| Serviços | Sufixo `Service` |
| Funções e variáveis | camelCase |
| Constantes globais | UPPER_SNAKE_CASE quando apropriado |
| Classes CSS | BEM |
| Variáveis CSS | Tokens e nomes descritivos |

Não altere padrões já consolidados sem necessidade.

## 6.4. CSS — BEM

O projeto adota BEM para organização das classes CSS.

Estrutura:

```css
.component {
  /* Bloco */

  .component__element {
    /* Elemento */

    .component__element--modifier {
      /* Modificador */
    }
  }

  .component--modifier {
    /* Modificador do bloco */
  }
}
```

Exemplo:

```css
.lesson-card {
  display: flex;
  gap: var(--spacing-md);

  .lesson-card__header {
    display: flex;
    align-items: center;
  }

  .lesson-card__title {
    font-weight: 700;
  }

  .lesson-card__status {
    border-radius: var(--radius-sm);

    .lesson-card__status--completed {
      background: var(--color-success);
    }

    .lesson-card__status--pending {
      background: var(--color-warning);
    }
  }

  .lesson-card--highlighted {
    box-shadow: var(--shadow-hard);
  }
}
```

### Regras de BEM

- Blocos representam componentes independentes.
- Elementos pertencem a um bloco.
- Modificadores representam variações de aparência ou estado.
- Não crie classes excessivamente específicas.
- Evite dependências acidentais entre componentes.
- Não utilize nomes genéricos que possam gerar conflitos.

## 6.5. CSS Nesting

O projeto utiliza CSS Nesting nativo.

Utilize o nesting para manter os estilos de um componente agrupados e legíveis.

Evite repetir seletores longos quando o nesting resolve o problema.

Não substitua a metodologia por CSS Modules.

Cada componente deve possuir seu próprio arquivo CSS quando essa organização fizer sentido e estiver alinhada à estrutura existente.

## 6.6. Organização dos arquivos CSS

Prefira:

```text
LessonCard/
├── LessonCard.jsx
└── LessonCard.css
```

Evite criar folhas de estilo enormes para funcionalidades diferentes.

O arquivo `index.css` deve continuar concentrando os estilos globais, tokens e configurações compartilhadas.

Não mova estilos específicos de componentes para o arquivo global sem uma justificativa real.

## 6.7. Estados de interface

Toda funcionalidade que dependa de dados deve considerar os seguintes estados:

- Loading.
- Sucesso.
- Vazio.
- Erro.
- Sem resultados após aplicação de filtros.
- Dados indisponíveis ou incompletos, quando aplicável.

Não confunda estado vazio com estado de erro.

Não deixe a interface em branco enquanto aguarda uma requisição.

Mensagens e ações devem ser adequadas ao estado apresentado.

---

# 7. Integração com a API

## 7.1. Cliente HTTP

A integração frontend utiliza:

```text
apps/web/src/services/api/client.js
```

A URL da API é configurada por:

```env
VITE_API_URL
```

O endereço padrão identificado é:

```text
http://localhost:3333
```

O cliente possui tratamento de erros por meio de `ApiError`, suporte a cookies e envio de bearer token quando fornecido.

Também oferece suporte a `AbortSignal`.

Antes de implementar uma chamada HTTP, entenda como o cliente já existente funciona.

Não crie um cliente HTTP alternativo sem uma necessidade concreta.

## 7.2. Serviços

Serviços devem encapsular as operações relacionadas à API.

Estrutura conceitual:

```js
const lessonsService = {
  async getLessons() {
    // Comunicação com a API
  },
};

export default lessonsService;
```

O exemplo é apenas ilustrativo. Preserve as convenções reais dos serviços existentes.

## 7.3. Mocks

O projeto possui mocks em algumas funcionalidades.

Regras para utilização:

- Mocks devem permanecer identificáveis.
- Não apresentar dados simulados como se fossem dados reais da API.
- Não ocultar falhas de integração utilizando mocks silenciosamente.
- Não substituir uma chamada existente por dados estáticos apenas para evitar tratar erros.
- Organizar dados de demonstração nos locais previstos pela feature.

Quando não houver endpoint implementado, documente a limitação e mantenha a solução compatível com a arquitetura existente.

## 7.4. Contratos de API não implementados

É fundamental distinguir funcionalidades previstas no frontend de funcionalidades efetivamente disponibilizadas pelo backend.

A análise identificou referências no frontend a contratos que não estavam registrados no servidor naquele momento:

- `GET /notices`
- `GET /me/learning/continue`
- `GET /organizations`
- `GET /messages/recent`
- `GET /me/progress`
- `GET /settings/me`

A existência de modelos no Prisma não significa que exista um endpoint funcional para acessá-los.

Por exemplo, a presença de modelos relacionados a organizações ou mensagens não comprova que as rotas correspondentes estejam implementadas.

**Regra:** nunca invente endpoints nem presuma que uma rota planejada já existe.

Antes de integrar uma funcionalidade:

1. Consulte o serviço frontend.
2. Confira a definição das rotas no backend.
3. Verifique o controller e o service correspondentes.
4. Confira o formato real da resposta.
5. Identifique divergências antes de alterar o código.

## 7.5. Divergência identificada na integração de aulas

A análise identificou uma divergência importante entre o serviço de aulas do frontend e o backend.

O `lessonsService` do frontend utiliza uma chamada para:

```http
GET /sessions
```

Entretanto, o backend registra o prefixo:

```text
/attendance
```

As operações identificadas para sessões estão relacionadas a:

```http
GET /attendance/classes/:classId/sessions
GET /attendance/sessions/:id
```

Também existe uma divergência potencial no formato dos dados.

O backend utiliza campos como:

```text
classGroupId
classSubjectName
```

Enquanto o mapper frontend espera uma estrutura aninhada com:

```text
classGroup
classSubject
```

Não ignore essas diferenças.

Antes de implementar alterações relacionadas a aulas, verifique os contratos atuais e adapte a camada responsável pela normalização dos dados.

Não compense incompatibilidades estruturais com acessos inseguros ou verificações espalhadas por toda a interface.

---

# 8. Rotas e navegação

As rotas identificadas em `apps/web/src/app/App.jsx` incluem:

| Caminho | Funcionalidade |
|---|---|
| `/login` | Login |
| `/cadastro` | Cadastro |
| `/` | Home |
| `/conversas` | Conversas privadas |
| `/aulas` | Aulas |
| `/comunidades` | Comunidades |
| `/comunidades/:communityId` | Detalhes da comunidade |
| `/conquistas` | Conquistas |

A proteção das rotas é realizada por `ProtectedRoute`.

Foi identificado que essa proteção depende da configuração:

```env
VITE_ENABLE_AUTH=true
```

Quando a variável não está habilitada, a proteção pode permanecer desativada para o ambiente correspondente.

Não altere o comportamento de autenticação ou proteção de rotas sem compreender os efeitos sobre o ambiente de desenvolvimento e produção.

A análise também identificou `src/app/routes.jsx` sem conteúdo funcional naquele momento. Confira a implementação atual antes de utilizá-lo ou reorganizar as rotas.

---

# 9. Estado atual das funcionalidades

Esta seção descreve o estado identificado durante a análise do projeto. Ela deve ser atualizada conforme novas funcionalidades forem implementadas.

## 9.1. Autenticação

A área de autenticação possui serviços relacionados a login e cadastro.

O frontend se comunica com os serviços correspondentes, enquanto o backend possui mecanismos próprios de autenticação e gerenciamento de tokens.

Não substitua ou duplique os mecanismos existentes.

### Contrato de sessão vigente

O modelo de sessão é único e não deve ser duplicado em outros mecanismos de armazenamento.

- **Access token**: permanece apenas em memória no frontend (React Context), com validade curta, enviado no cabeçalho `Authorization: Bearer`.
- **Refresh token**: viaja em cookie `HttpOnly` (`refreshToken`, `Path=/auth`), gravado pelo backend e inacessível ao JavaScript. O valor persistido no banco é apenas o hash SHA-256.
- **Rotação**: cada renovação emite um novo refresh token e revoga o anterior. O reuso de um token já revogado é rejeitado e encerra a sessão.
- **Sem `localStorage`**: nenhum token é gravado em `localStorage`, `sessionStorage` ou afins.
- **Frontend**: `AuthProvider` restaura a sessão ao carregar a aplicação chamando `POST /auth/refresh` (cookie automático) e depois `GET /auth/me`. Enquanto a restauração está em andamento, `isInitializing` é verdadeiro e as rotas protegidas não redirecionam prematuramente.
- **Logout**: `POST /auth/logout` revoga o refresh token no banco e limpa o cookie.

O cadastro em duas etapas envia os dados no contrato da API (`email`, `password`, `confirmPassword`, `fullName`, `cpf`, `phone`, `education`), com `cpf` e `phone` normalizados apenas para dígitos. A validação do frontend é conveniência de UX; o backend continua sendo a autoridade final.

## 9.2. Home

A Home possui componentes de dashboard e widgets para apresentar informações ao usuário.

Entretanto, parte das informações ainda utiliza mocks ou depende de contratos planejados.

Ao trabalhar nessa área, diferencie dados efetivos de dados simulados.

## 9.3. Aulas

A feature de Aulas apresenta uma implementação relativamente desenvolvida.

Foram identificados elementos como:

- Agenda e listagem.
- Filtros.
- Estatísticas.
- Próxima aula.
- Detalhes de aulas.
- Hooks.
- Services.
- Mappers.
- Mocks.

Essa funcionalidade deve ser considerada uma referência importante de organização interna, respeitando as inconsistências de integração documentadas anteriormente.

## 9.4. Comunidades

A área de Comunidades possui:

- Listagem de comunidades.
- Página de detalhes da comunidade.
- Chat.
- Integração visual com informações de aulas.

Parte dessa experiência ainda utiliza dados simulados.

Não presuma que todos os recursos visuais já estão conectados a serviços reais do backend.

## 9.5. Cursos

A rota de Cursos existe, mas a página foi identificada como uma estrutura inicial, ainda sem a implementação completa da experiência.

Não confunda a existência da rota com a conclusão da funcionalidade.

## 9.6. Conquistas

A rota de Conquistas também foi identificada como uma estrutura inicial, com implementação ainda limitada.

Novos recursos devem seguir os padrões visuais e arquiteturais estabelecidos no restante da aplicação.

## 9.7. Perfil

O gerenciamento de perfil possui um modal que utiliza o serviço de perfil do backend.

Ao realizar alterações nessa área, preserve o fluxo de integração existente e os comportamentos de abertura, fechamento e atualização dos dados.

## 9.8. Configurações

O modal de configurações contém preferências locais, incluindo:

- Tema.
- Preferência de redução de movimento.

Também existem referências a integrações planejadas com a API.

Não apresente configurações locais como se estivessem sincronizadas com o backend.

## 9.9. Avisos e progresso

Existem componentes e referências relacionados a notificações, avisos e acompanhamento de progresso.

Parte dessas informações ainda depende de mocks ou contratos não registrados no backend.

## 9.10. Chamadas (Voice/Video)

**Estado Atual (Backend):** O backend já possui a infraestrutura base para chamadas de áudio/vídeo em comunidades:

- **Models Prisma:** `CommunityCall` e `CommunityCallParticipant` (schema.prisma linhas ~1201-1236)
- **Realtime Signaling:** Socket.IO implementado em `src/realtime/callSignaling.ts` para sinalização de convites, recusa e encerramento de chamadas (eventos `calls:invite`, `calls:decline`, `calls:end`, `calls:incoming`, `calls:declined`, `calls:ended`)
- **Autenticação Socket.IO:** Validação de JWT access token no handshake, associação do usuário a sala `user:{userId}`
- **Integração Express:** Socket.IO anexado ao HTTP server em `server.ts` (path `/socket.io`, CORS configurado)

**Frontend:** Não há implementação de interface, serviços ou contratos de API dedicados a essa área.

**Antes de implementar no frontend:**
1. Examine `src/realtime/callSignaling.ts` para entender os eventos Socket.IO disponíveis
2. O backend usa LiveKit para transporte de mídia (planejado) — o Socket.IO faz apenas a sinalização de negócio (convite, aceite, recusa, fim)
3. Verifique se há endpoints REST para criar/listar chamadas (atualmente não expostos — apenas sinalização via WebSocket)
4. Considere integração com `@livekit/components-react` para UI de chamada

Não presuma que já existe uma implementação completa de interface, serviço, rota frontend ou contrato de API dedicado a essa área.

---

# 10. Datas, horários e localização temporal

A área de aulas utiliza utilitários de formatação de datas com `Intl.DateTimeFormat` e configuração de português brasileiro.

Tenha cuidado ao manipular datas no JavaScript.

Em especial, evite utilizar indiscriminadamente:

```js
new Date().toISOString().slice(0, 10)
```

`toISOString()` representa a data em UTC. Dependendo do horário local, a conversão pode resultar em um dia diferente daquele esperado pelo usuário.

Ao desenvolver funcionalidades de calendário, agenda, aulas ou chamadas:

- Diferencie datas de horários.
- Considere o fuso horário.
- Utilize os utilitários já existentes quando forem apropriados.
- Evite conversões implícitas desnecessárias.
- Preserve a consistência entre a data exibida e a data utilizada nas operações.

---

# 11. Acessibilidade e experiência de interação

A acessibilidade faz parte da qualidade obrigatória do produto.

Não trate acessibilidade como uma etapa opcional.

## 11.1. Estrutura semântica

Utilize elementos HTML adequados:

- `button` para ações.
- `a` para navegação.
- `form` para formulários.
- `label` para campos.
- Cabeçalhos em ordem hierárquica.
- Elementos semânticos para navegação e conteúdo.

Evite transformar elementos genéricos em controles interativos sem necessidade.

## 11.2. Teclado

Componentes interativos devem permitir navegação por teclado.

Considere:

- Tab.
- Shift + Tab.
- Enter.
- Espaço.
- Escape quando aplicável.
- Setas em componentes que exigem esse padrão.

Não implemente interações que dependam exclusivamente de hover.

## 11.3. Foco

Preserve indicadores visíveis de foco.

Utilize `:focus-visible` quando apropriado.

Não remova outlines sem fornecer uma alternativa visual acessível.

## 11.4. Modais e diálogos

Modais devem considerar:

- Controle de foco.
- Fechamento por Escape quando apropriado.
- Comportamento adequado de foco ao abrir e fechar.
- Semântica de diálogo.
- Identificação acessível do título.
- Prevenção de interação acidental com o conteúdo de fundo quando necessário.

## 11.5. Feedback acessível

Mensagens importantes devem ser comunicadas de forma adequada.

Considere `aria-live` para avisos dinâmicos quando fizer sentido.

Não dependa exclusivamente de mudanças de cor para representar estados.

---

# 12. Responsividade

Todas as novas funcionalidades devem considerar diferentes tamanhos de tela.

Não implemente layouts que funcionem exclusivamente na resolução utilizada durante o desenvolvimento.

Observe:

- Desktop.
- Tablet.
- Mobile.
- Áreas com conteúdo extenso.
- Listagens e tabelas.
- Modais.
- Menus e navegação.
- Componentes que dependem de hover.

A adaptação responsiva deve preservar a identidade visual e a hierarquia da interface.

Não resolva problemas de layout simplesmente escondendo informações importantes em telas menores.

---

# 13. Regras para agentes de IA

Esta seção é especialmente importante para agentes que executam alterações diretamente no repositório.

## 13.1. Antes de começar uma tarefa

Antes de escrever código:

1. Leia o escopo solicitado.
2. Inspecione a estrutura atual da funcionalidade.
3. Examine componentes semelhantes existentes.
4. Identifique hooks, services e mappers relacionados.
5. Verifique os tokens e padrões visuais utilizados.
6. Confirme se a funcionalidade depende de uma API existente.
7. Identifique possíveis impactos em outras áreas.

Não comece a implementação presumindo que a arquitetura ainda está exatamente como descrita neste documento.

O código existente é a referência para o estado atual do projeto.

## 13.2. Respeito ao escopo

O escopo definido pelo responsável pelo projeto é obrigatório.

Exemplos:

- Se a solicitação limitar o trabalho a `apps/web`, permaneça nessa pasta.
- Se a tarefa envolver apenas uma feature, não refatore outras funcionalidades sem necessidade.
- Se a tarefa solicitar somente planejamento, não implemente o código.
- Se a tarefa solicitar uma alteração visual, preserve a lógica funcional existente.
- Se a tarefa solicitar uma refatoração, não aproveite para introduzir mudanças funcionais não relacionadas.

Não interprete uma melhoria desejável como autorização para ampliar o escopo.

## 13.3. Investigue antes de criar

Antes de criar qualquer elemento, pesquise se já existe uma solução apropriada.

Verifique:

- Componentes reutilizáveis.
- Hooks existentes.
- Funções utilitárias.
- Tokens CSS.
- Serviços.
- Mappers.
- Providers.
- Modais.
- Componentes de layout.
- Padrões de interação.

Evite duplicações.

## 13.4. Preserve a arquitetura

Não concentre toda a lógica em um único arquivo.

Não crie componentes monolíticos.

Não coloque requisições diretamente em elementos de apresentação sem justificativa.

Não misture responsabilidades de frontend e backend.

Não introduza abstrações desnecessárias.

Não reorganize diretórios inteiros para resolver um problema pontual.

## 13.5. Não invente funcionalidades

Não presuma a existência de:

- Endpoints.
- Campos de resposta.
- Permissões.
- Estados de negócio.
- Dados de usuários.
- Regras de frequência.
- Comportamentos de notificações.
- Integrações externas.

Quando uma informação não estiver disponível no código ou na documentação, investigue antes de implementar.

Quando ainda não for possível confirmar determinado comportamento, deixe a limitação explícita.

## 13.6. Qualidade visual

Toda implementação visual deve:

- Respeitar a identidade do Guru's Educa.
- Reutilizar tokens existentes.
- Manter coerência entre componentes.
- Possuir estados interativos.
- Considerar os temas claro e escuro.
- Ser responsiva.
- Preservar legibilidade.
- Evitar aparência genérica.
- Não introduzir elementos decorativos sem propósito.

Não basta fazer a funcionalidade funcionar: ela precisa parecer parte do produto.

## 13.7. Qualidade de código

Priorize:

- Código legível.
- Funções com responsabilidades claras.
- Componentes coesos.
- Nomes descritivos.
- Baixo acoplamento.
- Tratamento de erros.
- Reutilização consciente.
- Consistência com os padrões já existentes.

Evite:

- Duplicação de lógica.
- Condicionais excessivamente complexas.
- Valores fixos desnecessários.
- Tratamento silencioso de erros.
- Dependências desnecessárias.
- Efeitos colaterais difíceis de rastrear.
- Comentários que apenas repetem o código.

## 13.8. Verificação após implementação

Sempre que possível, execute as verificações adequadas à área modificada.

No frontend:

```bash
npm run lint
npm run build
```

No backend:

```bash
npm run typecheck
```

Não declare a tarefa concluída sem verificar os resultados disponíveis.

Se algum comando falhar:

- Identifique se o erro foi introduzido pela alteração.
- Corrija problemas relacionados à tarefa.
- Informe limitações preexistentes quando não forem parte do escopo.
- Não esconda erros de compilação ou lint.

Não invente resultados de testes.

---

# 14. Comandos de desenvolvimento

## 14.1. Instalação

Na raiz:

```bash
npm install
```

## 14.2. Frontend

```bash
npm run dev:web
```

Scripts identificados em `apps/web`:

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## 14.3. Backend

```bash
npm run dev:api
```

Scripts identificados em `apps/api` incluem:

```bash
npm run dev
npm run start
npm run typecheck
npm run test
```

## 14.4. Banco de dados

Na raiz:

```bash
npm run db:migrate
npm run db:studio
```

A configuração do banco utiliza PostgreSQL e a variável `DATABASE_URL`.

Consulte:

```text
apps/api/.env.example
```

Não inclua segredos ou arquivos `.env` no controle de versão.

---

# 15. Princípios inegociáveis

As regras abaixo resumem o comportamento esperado de qualquer agente que trabalhe no Guru's Educa.

1. **Respeite o escopo:** não modifique áreas que não foram autorizadas.
2. **Preserve a identidade visual:** o produto possui uma linguagem própria; não gere uma interface genérica.
3. **Siga BEM e CSS Nesting:** mantenha a organização dos estilos.
4. **Respeite a arquitetura feature-based:** mantenha responsabilidades bem separadas.
5. **Reutilize com consciência:** não duplique soluções nem crie abstrações prematuras.
6. **Não invente contratos:** confirme endpoints, respostas e regras no código real.
7. **Separe mocks de dados reais:** nunca esconda integrações incompletas.
8. **Considere acessibilidade:** teclado, foco, semântica e feedback são requisitos.
9. **Considere os dois temas:** claro e escuro precisam continuar funcionais.
10. **Preserve segurança:** não contorne autenticação ou autorização.
11. **Verifique suas alterações:** execute lint, build ou typecheck conforme o escopo.
12. **Documente limitações:** seja transparente sobre o que está implementado e o que ainda depende de outras áreas.

---

# 16. Orientação final

O Guru's Educa deve evoluir como um produto coeso, e não como um conjunto de páginas independentes.

Cada nova funcionalidade precisa respeitar a arquitetura existente, contribuir para a experiência educacional e manter a identidade visual do projeto.

O agente deve agir como parte de uma equipe de desenvolvimento responsável por um produto real: investigar antes de modificar, preservar o que funciona, evitar decisões arbitrárias e entregar implementações consistentes.

**Em caso de conflito entre este documento e o código atual, investigue a divergência. O código atual e as instruções explícitas do responsável pelo projeto são as referências para a implementação.**

Este documento é uma referência de contexto, não uma autorização para modificar partes do sistema fora do escopo solicitado.