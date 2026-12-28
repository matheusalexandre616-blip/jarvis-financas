# Jarvis Finance

App de finanças pessoais em português, instalável no celular (PWA), com cálculos feitos no aparelho, conta opcional na nuvem e assistente com IA. Site estático em HTML, CSS e JavaScript puro, **sem build e sem dependências**.

## O que tem
| Área | Telas |
|---|---|
| Geral | **Início** (17 blocos que você liga, desliga e reordena; período de 1 a 12 meses ou ano), **Extrato** (busca e filtros), **Calendário** (mês, semana, dia, próximos 7/15/30 dias), Receitas, Despesas |
| Inteligência | **Assistente**, **Saúde financeira** (nota de 0 a 100 com critérios abertos), **Futuro financeiro** (30 dias a 12 meses, 3 cenários, premissas editáveis), **Radar de despesas** |
| Patrimônio | Contas e transferências, **Cartões** (fechamento, vencimento, limite, faturas), Parcelamentos, Assinaturas e recorrentes, Dívidas |
| Planejar | Orçamento por categoria, Fluxo de caixa, **Metas** (contribuições, ritmo, simulação), **Relatórios** (12 tipos em PDF, Excel e CSV) |
| Sua conta | Notificações, Histórico de alterações (restaura o que foi excluído), Configurações |

Regras do produto: nada é inventado (sem lançamentos, a tela fica vazia), estimativa sempre aparece marcada, e nada é gravado, alterado ou excluído sem a pessoa confirmar. O app **não se conecta a bancos** e não movimenta dinheiro.

## Arquitetura
```
public/              site publicado no Render
  index.html         ordem dos scripts e política de segurança (CSP)
  styles.css         design system: variáveis no topo, componentes por seção
  sw.js              abre sem internet, recebe Web Push (ao mudar arquivos, suba VERSAO)
  js/
    util, categorias, store        formatos, categorias, dados (validação, migração, histórico, backup)
    calc, planos, analista         mês, faturas, saldos, metas, recorrentes, raio-X
    inteligencia, relatorios       períodos, saúde, futuro, calendário, radar, busca, 12 relatórios
    operacoes, forms, anexos       validar, gravar, excluir; formulários; fotos e PDFs (IndexedDB)
    voz, ferramentas, ia           entende frases; ferramentas que a IA pede; conversa com o servidor
    ui, charts, notif, nuvem, app  estrutura e componentes, gráficos, avisos, conta, eventos
    views/                         uma tela (ou grupo) por arquivo
supabase/
  migrations/                      esquema do banco, em ordem de data; pode rodar mais de uma vez
  functions/enviar-lembretes       Web Push às 10h
  functions/jarvis-ia              conversa com a API da Anthropic
tests/                             npm test
```
- **Valores** são somados em centavos; as parcelas sempre fecham o total da compra. Datas usam o fuso do aparelho e os avisos do servidor, o de Brasília.
- **Dados:** `localStorage` (`jarvis-financas-v2`) e, com login, a tabela `cofres` (um documento por pessoa, com RLS). A gravação confere a versão: se outro aparelho mudou antes, o app pergunta qual manter. O servidor guarda uma versão por dia, das últimas 30.
- **IA:** o app manda a pergunta; o modelo pede ferramentas; o app calcula **no aparelho** e devolve só aquele resultado. As ferramentas são de leitura; as de mudança só mostram um cartão de confirmação. Sem a IA, as mesmas perguntas são respondidas por regras locais.
- **Erros** ficam registrados só no aparelho (Histórico de alterações), sem valores nem descrições.

## Rodar e testar
```
npm test              # Node 20 ou mais novo
npx serve public      # abre o app em http://localhost:3000
```

## Publicar
Render, site estático: diretório `public`, sem comando de build. Depois do merge na `main`, use **Manual Deploy** se o deploy não começar sozinho.

## Ativar o servidor (Supabase)
1. **Banco:** no SQL Editor, rode os arquivos de `supabase/migrations/` na ordem do nome. Não apagam dados.
2. **Avisos às 10h:** publique `enviar-lembretes` com `segredo.ts` (`export const VAPID_PRIVADA = "..."`), que não vai para o repositório.
3. **Conta:** crie a sua conta no app, em Configurações, **antes** do passo 4. O e-mail é confirmado na hora, então a lista só deve ter e-mails que já têm dono.
4. **IA:** publique `jarvis-ia` e cadastre em Edge Functions > Secrets:

| Segredo | Para quê |
|---|---|
| `ANTHROPIC_API_KEY` | chave da API (obrigatório) |
| `IA_EMAILS` | e-mails liberados, separados por vírgula (obrigatório; sem ele ninguém usa) |
| `IA_MODELO` | opcional, padrão `claude-opus-5-6`, que exige retenção de dados de 30 dias na Anthropic |
| `IA_LIMITE_DIA` | opcional, padrão 60 perguntas por pessoa |

5. **Recuperar senha:** em Authentication > URL Configuration, coloque o endereço do app em Site URL e Redirect URLs.

## O que depende de fora ou tem limite conhecido
- No iPhone, notificação só funciona com o app na Tela de Início (iOS 16.4+), e a voz usa o microfone do teclado, por limite do Safari.
- E-mail e WhatsApp não estão integrados, por isso não aparecem como canal.
- Anexos ficam só no aparelho e não entram no backup nem na nuvem.

**Dados reais nunca vão para este repositório.** Os testes usam só dados fictícios.
