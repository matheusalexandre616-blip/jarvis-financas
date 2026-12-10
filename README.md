# Jarvis · Finanças pessoais

Primeira versão do app de finanças pessoais Jarvis: site estático e responsivo (HTML, CSS e JavaScript puro, sem build).

## Telas
Tudo é organizado mês a mês (seletor de mês no topo).
- **Visão geral:** saldo, receitas, gastos fixos e variáveis, gastos por categoria, últimos 6 meses, análise do Jarvis e últimos lançamentos.
- **Receitas:** lançamento de salário e outros ganhos; "Repetir todo mês" cria uma receita fixa.
- **Gastos fixos:** compromissos que se repetem todo mês (aluguel, internet, plano de saúde...), com vencimento, controle de pago/a pagar e comprometimento da renda. Encerrar um fixo mantém o histórico dos meses anteriores.
- **Gastos variáveis:** lançamentos do dia a dia por categoria e forma de pagamento, orçamento por categoria.
- **Relatórios:** resumo do ano, tabela e gráfico mês a mês, gastos por categoria, fixos x variáveis, regra 50-30-20 e exportação em CSV.
- **Investimentos:** sugestão de divisão da sobra, opções de investimento e simulador de aportes.

Os lançamentos ficam salvos no navegador (localStorage). As taxas do simulador são ilustrativas.

## Rodar localmente
Abra `public/index.html` no navegador, ou rode `npx serve public`.

## Deploy
Publicado no Render como site estático: diretório de publicação `public`, sem comando de build.
