# Jarvis · Finanças pessoais

App de finanças pessoais responsivo, visual **Dark Fintech Premium** (com tema claro opcional). Site estático em HTML, CSS e JavaScript puro, sem build.

## Seções
- **Visão geral:** saldo disponível, receitas, despesas e saldo projetado (marcado como estimativa), comparação com o mês anterior, indicadores, fluxo de caixa, despesas por categoria (clique para ver os lançamentos), evolução do saldo, próximas contas e vencidas, faturas, metas, orçamento, últimas movimentações e o painel do Jarvis.
- **Lançamentos:** tabela com busca, filtros (tipo, categoria, conta, status) e paginação.
- **Receitas** e **Despesas:** previsto x recebido, fixos, variáveis e parcelas.
- **Contas bancárias:** saldo por conta (saldo inicial + recebido − despesas pagas) e resumo por conta/banco.
- **Cartões de crédito:** fatura do mês, uso do limite, marcar fatura como paga.
- **Parcelamentos** e **Dívidas** (contas atrasadas com juros, taxa ao mês e mínimo), com **simulador de quitação**: avalanche (maior juros primeiro) x bola de neve (menor dívida primeiro), mostrando prazo, juros pagos e a ordem.
- **Fluxo de caixa:** projeção dia a dia para 30, 60 ou 90 dias (estimativa), partindo do saldo das contas e do que já entrou e saiu no mês; receitas previstas entram na data, contas não pagas saem no vencimento (vencidas contam hoje) e compras em cartão cadastrado saem no vencimento da fatura. Avisa o dia em que o saldo fica negativo.
- **Planejamento mensal:** orçamento por categoria, próximas contas, vencidas e faturas.
- **Metas financeiras:** **reserva de emergência** (3, 6 ou 12 meses dos gastos fixos, com meses de fôlego), metas com aportes, simulador e opções de investimento.
- **Relatórios:** ano mês a mês, categorias, fixos x variáveis x parcelas, comparação entre meses e exportação CSV.
- **Assistente Jarvis IA:** regras locais que leem só os seus lançamentos ("gastei 45 no mercado", "quanto sobrou?", "compare com o mês passado"). Tem **comando de voz**: o botão de microfone usa o reconhecimento de fala do próprio navegador (Web Speech API, pt-BR) para frases como "Jarvis, adicionar gasto, 30 reais delivery alimentação" ou "Jarvis, adicionar receita 10,00"; antes de salvar, o Jarvis mostra valor, descrição e categoria para confirmar. Funciona no Chrome, Edge e Safari; o áudio é transcrito pelo serviço do navegador (Google ou Apple), e só o texto fica no app.
- **Configurações:** nome, tema, modo discreto, backup e importação, e **notificações no celular**.

## App instalável e notificações
- `manifest.webmanifest` + `sw.js` (service worker): o Jarvis pode ser instalado na Tela de Início e abre sem internet (rede primeiro, cópia em cache como reserva).
- `js/notif.js`: avisos calculados no próprio aparelho a partir dos lançamentos: contas a vencer (no dia ou até 5 dias antes) e vencidas, orçamento da categoria a 80% e estourado, mês fechando no vermelho (estimativa) e lembrete semanal de backup. Cada aviso sai uma vez só; no modo discreto os valores ficam fora da notificação.
- No iPhone (iOS 16.4+), notificações só funcionam com o app instalado pela opção **Adicionar à Tela de Início** do Safari.
- Sem servidor, os avisos saem quando o app está aberto ou volta para a tela. O `sw.js` já trata o evento `push` para quando houver um backend de Web Push.

Regra de cálculo: saldo do mês = recebido − (fixos + variáveis + parcelas). Nada é inventado: sem lançamentos, o app mostra estados vazios. Estimativas e simulações são sempre sinalizadas.

## Dados
Ficam só no navegador (localStorage, chave `jarvis-financas-v2`). Ao atualizar para a versão 4 uma cópia dos dados antigos é guardada automaticamente. Use Configurações > Exportar/Importar backup. **Dados reais nunca vão para este repositório.**

## Código
`public/js/`: `util.js` (formatos, ícones), `store.js` (armazenamento e backup), `calc.js` (cálculos), `charts.js` (gráficos SVG), `ui.js` (estrutura e navegação), `views/*.js` (telas), `voz.js` (entende comandos de lançamento e o microfone), `app.js` (eventos).

## Rodar localmente
Abra `public/index.html` no navegador, ou rode `npx serve public`.

## Deploy
Render, site estático: diretório de publicação `public`, sem comando de build.
