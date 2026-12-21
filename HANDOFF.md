# Painel Unificado LIGCEL — documento de passagem

Dono do projeto: Luan Sadraque Dantas (luandantas00@gmail.com), gerente de filial na Claro, DDD 75 (Bahia). Fala português. Prefere respostas diretas, sem jargão, e passos "clique aqui" quando precisa agir.

## O que é

Um site único que reúne três painéis que antes eram artefatos separados do Claude:

1. **Ritmo Comercial** e **Minha Meta** (`apps/ritmo.html`)
2. **Aparelhos e Chip** (`apps/aparelhos.html`)
3. **Comissão e Meta** (`apps/comissao.html`)

Hospedagem: GitHub Pages (repositório `dashboard-ligcel`, conta `luandantas00`), site em https://luandantas00.github.io/dashboard-ligcel/.
Banco e login: Supabase, projeto `dmdtnrafghrelpnvwoxa` (nome `painel-unificado-ligcel`, região sa-east-1).

## Arquitetura

- Site estático, JavaScript puro, sem build. Biblioteca `supabase-js 2.45.4` (jsDelivr) e `xlsx 0.18.5` (cdnjs) carregadas por CDN.
- `index.html` + `assets/shell.js` + `assets/shell.css`: login, abas por perfil, título editável, cadastros, importação de dados.
- `config.js`: URL do Supabase, chave `anon` (pública por desenho) e `versao`, usada para furar cache ao buscar os HTML dos apps. **Aumente `versao` a cada alteração em `apps/*.html`.**
- Cada painel (`apps/*.html`) roda dentro de um `iframe srcdoc`. O shell injeta uma ponte `window.__painel` e um prelúdio que imita o ambiente original de cada app:
  - Ritmo: simula `google.script.run.lerBase/salvarBase` e `google.script.url.getLocation` (`p = 'vendedor'` para Minha Meta, `'ritmo'` para o painel completo).
  - Aparelhos: simula `window.claude.use('artifact').publish`, injeta `window.__SEED` e `window.__EXCL`.
  - Comissão: o app chama `parent.__painel.comissaoInit()`, `comissaoSalvarVw()` e `comissaoPublicarCfg()`.
- `assets/comissao-nucleo.js`: funções puras do cálculo da Comissão (`aggregateRows`, `mergeData`, `subsetByLoja`, `defaultCfg`, `mergeCfg`), usadas pelo shell para importar. Foi extraído do app original; **o mesmo núcleo está embutido em `apps/comissao.html`**. Se mudar um, mude o outro. (`mergeData` agora carrega `MN`, o primeiro dia de venda de cada mês; a cópia dentro de `apps/comissao.html` no GitHub ainda pode estar sem essa linha, sem impacto prático.)

## Perfis e permissões

| Perfil | Cria | Vê |
|---|---|---|
| dono | admin, gerente, vendedor | tudo, todas as lojas |
| admin | gerente, vendedor | igual ao dono, mas não altera o dono nem outros admins (**suposição minha, ainda não confirmada pelo Luan**) |
| gerente | vendedor (só da própria loja) | Ritmo Comercial, Minha Meta e Comissão e Meta, só da própria loja. Na Comissão: abas Painel e Metas da loja (sem Aparelho nem Simulador) |
| vendedor | ninguém | só Minha Meta, da própria loja |

Usuários só são criados pela Edge Function `usuarios` (cadastro público desligado no Supabase). Senha mínima de 8 caracteres. O trigger em `auth.users` cria o perfil de dono apenas para `luandantas00@gmail.com`.

## Banco (Supabase)

Tabelas: `lojas`, `profiles`, `app_config`, `datasets`. Tabelas antigas vazias: `profiles_antigo`, `app_config_antigo`, `datasets_antigo` (podem ser removidas quando houver certeza).
Funções: `meu_papel()`, `minha_loja()` (security definer, execução só para `authenticated`), trigger `handle_new_user()`.
Todas as tabelas têm RLS. Políticas conhecidas em `datasets`: `dados_escrever` (dono/admin), `dados_ler_gestao`, `dados_ler_gerente` (chaves `ritmo%` e `comissao%` da própria loja), `dados_ler_vendedor` (`ritmo%` da própria loja), `dados_gerente_vw` (gerente grava `comissao-vw:<loja_id>` da própria loja).

Chaves de `datasets` (campo `chave`):

- `ritmo` (base completa, só gestão) e `ritmo:<loja_id>` (recorte por loja)
- `aparelhos` (`{seed, excl, page}`; carga nova entra em `page.upd`, base cheia em `seed`)
- `comissao` (`{data, cfg, cfgAt}`, só gestão) e `comissao:<loja_id>` (`{data` recortado, `cfg, cfgAt}`)
- `ritmo-cfg` (`{metas, hc, dias, regras}` do Ritmo: metas por mês|loja|indicador, HC manual, dias úteis, regras de loja por vendedor; só gestão grava) e `ritmo-cfg:<loja_id>` (recorte da loja, lido por gerente e vendedor). Tudo que a gestão digita no Ritmo (⚙ Metas) é salvo aqui automaticamente.
- `comissao-vw:<loja_id>` (`{vw}`: divisão da meta entre vendedores, gravada pelo gerente)

Os dados do Excel nunca são guardados como arquivo, só como números agregados.

**Primeira tarefa sugerida:** exportar o SQL real da estrutura (tabelas, políticas, funções, trigger) para `supabase/schema.sql` e o código da Edge Function para `supabase/functions/usuarios/index.ts`. Hoje ambos existem só dentro do Supabase. O código da função foi lido do Supabase em 10/11/2026 e dá para recuperar a qualquer momento com a ferramenta de leitura de funções.

**Regra do Luan:** nada que alguém digite pode ficar salvo só no navegador. Metas/HC/dias/regras do Ritmo, metas do Aparelhos e configuração da Comissão salvam sozinhos no banco (autosave). Só tema/filtros ficam locais.

## Visual (tema "cyber-clean", 10/11/2026)
Dois temas: claro (padrão) e escuro fosco com glassmorphism e destaque ciano, fonte Inter + JetBrains Mono nos números. O botão ☾ Escuro / ☀ Claro no topo troca o tema do site e dos painéis (preferência guardada no navegador de cada pessoa, chave `painel_tema`). O shell usa `assets/shell.css`; cada painel recebe, injetado pelo shell, `assets/tema/base.css` + `assets/tema/<painel>.css` (sobrescrevem as variáveis dos apps; os `apps/*.html` mantêm o visual claro original, usado só se o botão Tema do Ritmo voltar para claro). Para mudar cores/estilo, edite esses CSS; não precisa mexer nos apps. Celular: topo compacto, filtros extras do Ritmo atrás de "Mais filtros", pílulas de Aparelhos com rolagem lateral, KPIs em 2 colunas.

## Comissão: versão 10/11-c do original (incorporada em 10/11/2026)
`apps/comissao.html` e `assets/comissao-nucleo.js` foram regerados a partir da versão nova do artefato original (id 87ebe11b…, versão 1794363019), via `build/build_comissao.py` (fora do repositório; recriar se precisar). Novidades do original: trava de comissão por produto (`cfg.travaInd`: mínimo/parcial/pleno por Controle, Pós, BL, TV, Aparelho), "Sugestão de metas por indicador e loja" na aba Metas e custo, e `MN` no mergeData. Mantidos do painel unificado: limite de aparelho em R$ 60, abas por perfil, ponte `parent.__painel`, autosave de metas/regras no banco (`saveDono`). Ao receber nova versão do original, repetir: gerar de novo e reaplicar o autosave em `saveDono`.

## Regras de negócio decididas

- **Aparelho = Valor Venda acima de R$ 60**, nos três painéis. **Chip = de R$ 10 a R$ 60.** Seguro Proteção Móvel fora da conta. (Antes: Ritmo usava 63, Aparelhos usava 50, Comissão usava 70.)
- **Lojas:** Ipirá e Serrinha usam o mesmo código de loja do Shopping Avenida (9MVY). O Ritmo separa pelas `regrasLoja` por vendedor (Ipirá desde 2026-07-01, Serrinha desde 2026-09-01). A importação aplica a mesma regra no Aparelhos, que agora tem 7 lojas. Se o Excel já vier com a coluna "Loja (Venda)" corrigida, o resultado é o mesmo.
- **Comissão:** vendedor conta na loja onde mais vendeu no mês (`lot` em `aggregateRows`). A configuração (escala, metas, divisão) começou do padrão (`defaultCfg`), por decisão do Luan; o material antigo tinha metas e escalas que não foram migradas. **Não apagar o artefato antigo de Comissão e Meta.**
- **Importação única (Importar dados, dono e admin):** o Luan sobe o Excel do Controle Celular, de preferência o acumulado do ano. O período do arquivo substitui o que já existia nele nos três painéis. Modo "Substituir tudo" refaz do zero. Comissão só é atualizada se o arquivo cobre desde o primeiro dia de venda já carregado do mês.
- **Papéis na tela:** vendedor e gerente não veem botões de configuração nem de atualizar base nos apps.

## Estado atual (10/11/2026)

- Versão em `config.js`: `2026-11-10-13` (tema cyber-clean + metas no banco + etapa 3; a publicada no GitHub pode ainda ser a `2026-11-06-7`).
- Base carregada em 06/11/2026, a partir de `HISTORICO ANO CC LIG SET.xlsx` (20.646 linhas, 02/01 a 06/11, 7 lojas). Ritmo com 10.264 registros; Aparelhos com 1.800 aparelhos e 8.323 chips; Comissão de jan a nov.
- **O projeto Supabase apareceu como `INACTIVE` e o banco não respondeu a consultas.** Verificar no painel do Supabase se está pausado e restaurar. Confirmar o plano da organização (o Luan disse que o plano dele não é gratuito).
- Fluxo de publicação hoje: o Luan baixa um zip e arrasta arquivos no GitHub pela web. É a principal fonte de erro (arquivo caindo na raiz, cache). Ir para o Claude Code com push direto resolve isso.

## O que falta fazer

**Etapa 3 — Ritmo LIGCEL (`apps/ritmo.html`) — FEITA em 10/11/2026 (versão 2026-11-10-8, aguardando publicação e conferência do Luan). Decisão: projeção sem amostra mínima (projeta sobre o real; se for 0, projeta 0).**
Feito: ranking por loja escondido, portabilidade removida da tela, seção Aparelho (qtd/receita/ticket) + Claro Troca + Seguro agrupadas, limite de R$ 60 no texto, ajustes de celular (1ª coluna fixa). Itens abaixo ficam como histórico.
1. Remover o segundo quadrante, "ranking por loja" (o que tem o totalizador).
2. Modernizar o detalhamento por indicador.
3. Adaptar todas as visões para celular, com visual moderno, simples e resumido.
4. Remover a visão de portabilidade e, no lugar, incluir a visão de aparelho: troca, Claro Troca e seguro, com quantidade por loja, variação e o quadrante de conversão sobre aparelho (como o que já existe em Claro Troca).
5. Manter "Minha Meta"; modernizar só se for fácil.
6. Combinado em 06/11: **projeções só aparecem com amostra mínima** (sugestão: 5 vendas na loja; abaixo disso, "poucos dados" e variações em cinza). Também vale nas tabelas de comparativo do Aparelhos. O corte de 5 ainda não foi confirmado pelo Luan.

**Etapa 4 — Comissão e Meta**
- Já ligada à entrada única e à hierarquia. Ajustes "pontuados" pelo Luan conforme for usando.

**Outros**
- Confirmar a suposição sobre o perfil admin.
- Teste real de login de gerente e de vendedor com usuários verdadeiros (testado só com simulação).
- Na tela do Ritmo para gerente/vendedor, o seletor de loja ainda mostra "Todas as lojas" além da loja dele.
- Pacote de segurança: schema SQL e função no repositório, rotina de backup dos dados que só existem no banco (usuários, lojas, metas, escalas, divisões).

## Como testar sem o ambiente real

Nos testes usei Playwright com o site servido localmente e respostas simuladas do Supabase (Auth, REST e a função), mais a biblioteca `supabase-js` e `xlsx` empacotadas localmente. Os testes cobriram: login por perfil, importação do Excel com prévia e gravação, abertura de cada painel por perfil e captura de tela em desktop e celular. Esses scripts não estão no repositório; vale recriá-los.

## Cuidados

- A chave `anon` no `config.js` é pública por desenho. **Nunca** colocar a chave `service_role` no código; ela só existe dentro da Edge Function.
- Não alterar `apps/*.html` sem aumentar `versao` em `config.js`.
- O Excel original contém CPF e dados de clientes. O painel só guarda números agregados e nomes de vendedores. Não mudar isso.

## Comissão — visão fácil do gerente (10/11-d)
- Gerente vê um cartão "Sua comissão no mês" + Franquia vendida + Comissão dos vendedores; card "Lojas" removido; no celular a tabela esconde colunas extras e o cabeçalho é opaco.
- Essas mudanças ficam só em apps/comissao.html e assets/tema/comissao.css. Se o original do Comissão for refeito, reaplicar.
- versao: 2026-11-10-14

## Vendedor / gerente — visão facilitada (10/11-e)
- Minha Meta (apps/ritmo.html): quem tem só uma loja (gerente/vendedor) não vê mais o filtro "Loja / Todas as lojas"; já abre na própria loja.
- Celular (assets/tema/ritmo.css): cada indicador mostra %, barra, Real/Projeção/Meta e o recado; "Meta por dia / Seu ritmo" ficam ocultos.
- versao: 2026-11-10-15

## Meta base = Comissão e Meta (10/11-g)
- Regra do Luan: a meta criada em Comissão e Meta > Metas (receita total, mix, % por loja, aparelho) é a BASE; dela saem as quantidades do Ritmo Comercial e do Minha Meta.
- apps/comissao.html: função metasParaRitmo() = meta em R$ de cada loja/indicador ÷ ticket médio -> quantidade (Controle, Pós, BL, TV; AP = meta aparelho ÷ ticket de aparelho). Roda sozinha após cada salvamento do dono e pelo botão "Enviar metas ao Ritmo e Minha Meta". Grava em ritmo-cfg (+ fatias por loja) via ritmoSalvarCfg. Seguro e Claro Troca seguem digitados só no Ritmo.
- apps/ritmo.html: aviso na aba de metas. Pendente: ligar também as metas do app Aparelhos (METAS q/r por loja) à mesma base.
- versao 2026-11-10-17.

## Aparelhos ligado à meta base (10/11-h)
- metasParaRitmo() agora também grava em datasets 'aparelhos' (page.metas['YYYY-MM'] = {q: unidades, r: receita R$} por loja) pela ponte nova window.__painel.aparelhosMetas / aparelhosLojas (shell.js). Aparelhos já acompanha unidade e receita.
- Pendente: "outra visão de receita" (outro link que o Luan vai trazer), visível só para o empresário (dono/admin).
- versao 2026-11-10-18.

## 10/11-i — Aba "Receita" (Visão de Receita) — só dono/admin
- `apps/receita.html` (veio do Apps Script do Luan): sem senha, sem Google. Base fica em `datasets` chave `receita` (payload D = {M,L,V,T,R,meta}).
- shell.js: ABAS `receita` (papeis dono/admin), `abrirReceita()`, bridge `receitaSalvar(txt)` (só gestão). Gerente/vendedor não veem a aba nem leem o dataset (RLS só libera ritmo%/comissao%).
- Base inicial NÃO embutida (site público): primeiro acesso mostra "Nenhuma base carregada"; subir BASE RECEITA.xlsx em "Atualizar base".
- Testado (e2e23): admin vê aba e grava; gerente/vendedor sem aba. versao 2026-11-10-19.
- Apps Script antigo: a senha dele ficou exposta no chat → trocar ou desativar essa implantação.
- 11/11 (versao 2026-11-11-20) Receita: removidos "Receita por mês e indicador" e "Ritmo diário acumulado". Ordem: Resumo, Destaques, Loja (abre indicador), Indicador, Vendedor (abre indicador; ausentes/sem venda recolhidos, abrem no clique), Multi, Tendência por indicador + Histórico da receita total (todos os meses).

## 11/11 — Multi-empresa, menu lateral, convites (versao 2026-11-11-21)
- Banco: tabela `empresas`; `empresa_id` em lojas, profiles, datasets, app_config (PK de datasets e app_config agora `(empresa_id, chave)`; upsert usa `onConflict: 'empresa_id,chave'`). Função `minha_empresa()`. RLS reescrita por empresa. LIGCEL = empresa `00000000-0000-4000-8000-000000000001`. Dono tem `empresa_id` nulo e escolhe a empresa no menu. SQL em `supabase/migrations/20261111_multi_empresa.sql`. Cópias de segurança: tabelas `bkp_20261111_*`.
- Papéis: dono (plataforma) > admin (= "Empresário" na tela) > gerente > vendedor. Aba "Empresas" só do dono: cria empresa + convida o empresário por link.
- Convite: Edge Function `usuarios` (código em `supabase/functions/usuarios/index.ts`) gera link com `token_hash`; o site abre `?token=…&tipo=invite|recovery`, faz `verifyOtp` e pede a nova senha. Não depende de e-mail nem de redirect do Supabase. Ações: nova_empresa, convidar, criar (senha provisória), gerar_link, redefinir_senha.
- Cadastros: lista "Vendedores com vendas no mês" (último mês da base, por loja, fora quadro excluído) com botão "Criar acesso".
- Layout: menu lateral fixo no computador; no celular abre com ☰.
- Envio automático de e-mail NÃO configurado (precisa SMTP próprio no Supabase); hoje o link é copiado ou enviado por WhatsApp.

## 11/11 — Rolagem única da página (versao 2026-11-11-22)
- Os painéis (iframes) crescem até a altura do conteúdo (`ligarAltura` em shell.js); a única rolagem é a da página. Topo e menu lateral ficam fixos (sticky).
- Nenhuma rolagem para o lado dentro dos painéis: `SEM_ROLAGEM_JS/CSS` (montarDoc) compacta tabelas largas e, se ainda não couberem, mostra cada linha como cartão (`vira-cartao`). Linhas de abas/chips quebram em várias linhas; gráficos SVG se ajustam à largura.
- `window.scrollTo` dentro do painel foi redirecionado para a página. Cabeçalhos "sticky" internos dos apps deixam de grudar (o topo do site é que gruda).
- Testes: e2e27 (rolagens por aba, 390px e 1366px) sem nenhuma rolagem interna.

## 11/11 — Segurança: estrutura e backup
- `supabase/schema.sql`: estrutura completa do banco (tabelas, funções, regras de acesso). `supabase/functions/usuarios/index.ts`: função de usuários/convites. `supabase/migrations/20261111_multi_empresa.sql`: migração aplicada.
- Backup do que só existe no banco (empresas, lojas, metas do Ritmo, configuração do Comissão, metas de Aparelhos): arquivo `backup-banco-2026-11-11.json`, guardado FORA do repositório (público). Bases de vendas (ritmo, comissao, aparelhos, receita) voltam importando o Excel.
- Cópias dentro do banco: tabelas `bkp_20261111_*` (podem ser apagadas depois que tudo estiver validado).
- Rotina: refazer o backup (consulta no SQL Editor ou pedindo ao Claude) antes de mudanças grandes e ao menos uma vez por mês.
- 11/11 (versao -23) Comissão e Meta: ao lançar a meta (total ou aparelho) sem porcentagens por loja, o painel preenche sozinho a divisão pela média da receita (comissão + comissão res de Controle, Pós, BL e TV) dos 3 meses anteriores (`pctMedia3`/`autoLojaPct`). Continua editável; só preenche quando a soma das porcentagens é zero. Botão "Média da receita (3 meses)" refaz a qualquer momento.

## 11/11 (versão -24) — Aparelhos e Chip reorganizado
- `apps/aparelhos.html`: nova seção **Visão gerencial** logo abaixo do topo (atingimento da meta por loja, mapa de calor loja × mês, aparelho × chip por loja, ticket médio e margem). Cada bloco é uma lista/grade em HTML, então nada se sobrepõe.
- Nova ordem: Visão gerencial → Análise do mês → Ritmo (meta) → Comparativo → Evolução → Ranking → Marcas → Chip.
- Evolução e Chip: gráfico em largura total e tabela embaixo (antes ficava em duas colunas e virava lista de cartões).
- Gráficos de barras: valores compactos ("47 mil"), fonte ajusta à largura e o mês parcial mostra "projeção" e "até hoje" em duas linhas, sem encostar nos vizinhos.
- Seção de upload fica escondida (o envio é feito em Importar dados); botão "Publicar" escondido porque o salvamento é automático.
- Subir no GitHub: `config.js` e pasta `apps` (assets não mudou).

## 14/11 (versão -25) — Seguro na meta e no pagamento + visual novo
- **Seguro** (`apps/comissao.html`, espelhado em `assets/comissao-nucleo.js`): vendas cuja coluna Plano/Serviço contém "seguro" passam a ser o indicador `seguro` (antes caíam em Serviços). Meta em quantidade (`metas[mês].seg`, dividida pelas lojas e vendedores como as demais). Pagamento: percentual fixo editável `cfg.segp = {v, g}` (padrão 10% e 4%, igual a Serviços) sobre comissão + comissão residencial, liberado junto com os serviços. Aparece no Painel (linha própria), em Metas (campo + coluna por loja), em Regras (percentuais), no custo de comissão e na tabela de Serviços. A meta vai ao Ritmo na chave `SEG`.
- O seguro só se separa dos serviços **na próxima importação da base** (a classificação acontece na leitura do Excel).
- **Visual**: tela de entrada em duas colunas (painel de marca + formulário, botão de mostrar senha), topo com logotipo e nome da seção, menu lateral com ícones, destaque do item ativo e cartão do usuário no rodapé. Arquivos: `index.html`, `assets/shell.css` (bloco "VISUAL v2"), `assets/shell.js` (ícones, `#crumb`, `#menuUser`).
- Subir no GitHub: `index.html`, `config.js`, pasta `assets` e pasta `apps`.

## 14/11 (versão -26) — Simulador AA e permissões do empresário
- Nova aba **Simulador AA** (`apps/simulador.html`, id `simulador`, só dono e empresário): simulador de comissão do canal AA (Manual de Remuneração 04.2026 v3), com classificação Elite/Prime/Select/Starter, Impulso, Single e Multi. Autônomo, sem banco; guarda a última simulação só no navegador (`localStorage` chave `simAA`).
- Empresário vê todas as abas menos Empresas (só o dono cria novas empresas/grupos). Em **Cadastros** ele cadastra lojas, administradores (outros empresários da mesma empresa), gerentes e vendedores. Função `usuarios` v3 aceita `admin` criando `admin`.
- Rodar uma vez no SQL Editor: `supabase/migrations/20261114_empresario_cria_administrador.sql` (permite ao empresário editar/desativar outros administradores da própria empresa e garante que ele pode cadastrar lojas).
- Subir no GitHub: `config.js`, `index.html`, pasta `assets` e pasta `apps`.

## 16/11 (versão -28) — venda diária de aparelho e dias úteis reais na Receita
- `apps/aparelhos.html`: nova seção no fim da página, **Venda diária de aparelho** (barras por dia, escolha de mês, de loja ou "Total grupo", e de quantidade ou receita; linha da média; sábado em tom mais claro). Só entram dias com venda no grupo (domingos, feriados e dias sem venda ficam de fora).
- `apps/receita.html`: filtro **Dias úteis · Contar só dias com venda** (ligado por padrão), que só aparece com mês parcial. Ligado: domingo = 0, feriado = 0, sábado = 0,5, segunda a sexta = 1, e dia decorrido sem nenhuma venda no grupo também vale 0 (cobre feriado não reconhecido). Os dias restantes do mês usam o calendário (sem saber se haverá venda). Desligado: volta ao cálculo antigo (segunda a sábado = 1). Afeta o fator de projeção e a regra "5+ dias úteis seguidos sem venda" dos vendedores.
- Feriados reconhecidos: nacionais fixos (1/1, 21/4, 1/5, 7/9, 12/10, 2/11, 15/11, 20/11, 25/12), 2 de julho (Bahia) e Sexta-feira Santa, de qualquer ano.
- Subir no GitHub: `config.js` e pasta `apps`.

## Versão 2026-11-16-29 — Dias úteis únicos e editáveis
- Regra única para TODOS os painéis com projeção (Ritmo, Minha Meta, Aparelhos, Receita, Comissão): segunda a sexta = 1, sábado = 0,5, domingo e feriado = 0. Removida a regra de "dia sem venda no grupo" e o checkbox da Receita; o ajuste manual por mês do Ritmo (DUMAN) deixou de valer (a aba Referência só explica).
- Calendário vive em `assets/shell.js`: `duSrc(ov)` injeta `window.DU` em cada iframe (`DU.peso/auto/soma/feriado/fmt/manual`). Feriados: nacionais fixos + 2 de julho (BA) + Sexta-feira Santa.
- Ajustes manuais: app_config `dias_uteis` = `{ov:{'AAAA-MM-DD':peso}}`; editor no menu lateral "Dias úteis" (dono/empresário): clique alterna 1 → 0,5 → 0; "Salvar para todos".
- Apps: Aparelhos `bd()`→`DU.soma`; Ritmo `wdaysIn`/`diaUtilIdx`/`diasDoMes` via DU (valores com decimal: `DU.fmt`); Receita `calcBD`; Comissão `duFator(mk,dd)` (kFactor e `pk`).
- Cache: config.js -29, shell.js?v=18, shell.css?v=15.

## Versão 2026-11-16-30 — Aparelhos por modelo (vendas x estoque x ofertas)
- Nova seção no fim de Aparelhos e Chip (`#secMod` em apps/aparelhos.html): o que vende por modelo, crescimento (projeção vs mês anterior, pelos dias úteis), estoque e cobertura em dias úteis, oferta vigente (preço, plano, Boost Claro Troca, BOGO) e ação (Abastecer / Atenção / Girar / Em dia). Painéis: Abastecer agora, Ofertas vigentes sem estoque, Estoque parado ou em excesso, Transferências entre lojas.
- Dataset novo `aparelhos-modelos` (só dono/admin; gerente/vendedor não leem): `{lojas, mods, vendas:[dia,loja,modelo,qtd,receita], estoque:{em,arquivo,itens}, mapa:{em,arquivo,itens}, tabela:{em,arquivo,preco}, campanha:{nome,ini,fim,itens}}`.
- `assets/modelos.js` (novo, carregado antes do shell): `chaveModelo` normaliza descrição de venda/estoque/oferta para a mesma chave (marca + modelo + armazenamento, sem cor/código de fábrica); `lerEstoque`, `lerMapa` (abas Ofertas Regulares e Boost Claro Troca), `lerTabela` (aba Aparelhos Consumo, Pré-pago à vista = preço de tabela).
- Vendas por modelo vêm do mesmo Excel do Controle Celular (coluna Descrição do Produto): `montarAparelhos` devolve `modDias` e `confirmarExcel` chama `montarModelos`. Importar o acumulado do ano uma vez para ter o histórico por modelo.
- Importar dados ganhou o cartão "Estoque e ofertas de aparelho" (estoque, Mapa de Ofertas, Tabela Nacional) e aceita `campanha-aparelhos.json` (destaques do deck Multi Friday, gerado em dados-para-importar/).
- Regra de precedência: campanha (deck) > Mapa de Ofertas > Tabela Nacional. Oferta fora da vigência aparece marcada; Boost vencido idem.
- Ritmo usado nas ações: últimos 30 dias até a última venda, em dias úteis (DU). Horizonte: do dado mais recente (vendas ou estoque) até o fim do mês (ou do mês seguinte se sobrarem menos de 3 dias úteis).
- Cache: config.js -30, shell.js?v=19, modelos.js?v=1.

## Versão 2026-11-16-31 — Abas em Aparelhos e Chip + visões estratégicas de abastecimento
- apps/aparelhos.html ganhou barra de abas no topo: "Visão geral" (tudo que existia) e "Estoque e abastecimento" (`#secMod`). Controle: `data-aba="geral|abast"` nas seções + `body[data-aba]` + CSS; escolha lembrada em localStorage `ligcel-ap-aba`; ao voltar para Visão geral chama `render()` (gráficos precisam de largura).
- Dentro de Estoque e abastecimento: filtros Mês/Loja + premissas editáveis (cobertura-alvo, padrão 15 dias úteis; efeito de oferta agressiva, padrão +30% de venda; guardadas em `ligcel-ap-est`) + 5 subabas: Por modelo (visão anterior, intacta), Giro e cobertura (curva ABC 80/95%, giro 30d, cobertura x alvo), Pedido sugerido (vende/dia útil × alvo − estoque, por modelo e por loja, valor ao custo; unidades repartidas por maior resto), Oferta x estoque (cobertura até o fim da vigência com ritmo +X%: sem estoque / vai faltar / estoque cobre / sobra para girar), Capital parado (R$ ao custo: parado 30d, acima da meta, >60 dias, por faixa de idade e por loja).
- Oferta agressiva = vigente e (Boost, BOGO, foco ou desconto ≥15% vs tabela). modOferta agora guarda `fim` da vigência; `modBuild` guarda `MD.ref` e `MD.uc` (custo unitário médio por modelo).
- Cache: config.js -31 (shell.js e index.html não mudaram).

## Versão 2026-11-23-32 — Aba Classificação (simulador do Manual de Remuneração AA 04.26)
- Nova aba "Classificação" (dono/admin): `apps/classificacao.html`, aberta por `abrirClassif()` em shell.js, que injeta `window.__RITMO` (dataset `ritmo`) e `window.__CLASSIF` (dataset `classificacao`, só gestão; RLS já bloqueia gerente/vendedor). Salva sozinha pela ponte `__painel.classifSalvar` (debounce 700 ms).
- Regras do manual aplicadas: ciclos trimestrais (Dez–Fev, Mar–Mai, Jun–Ago, Set–Nov), 6 critérios (PEX, Gross Móvel, Estrutural, BL Fixa, TV, Abastecimento), classe final = maior classe em que TODAS as metas foram cumpridas; grupo = soma do ciclo ÷ 3 ÷ nº de PDVs elegíveis; meta ponderada quando há loja em "cidade ≤ 70 mil"; BL Fixa/TV só têm meta nas lojas cabeadas, mas todas as vendas entram no resultado; estrutural: Select ≥1 loja novo layout, Prime ≥7 lojas e 60% novo, Elite ≥25 lojas e 60% novo (quiosque não conta; individual: layout novo permite até Select).
- Metas padrão (página 26 do manual; "≥ A 50/20/2" lido como 50/20/2): editáveis no fundo da página.
- Dados automáticos (da base do Ritmo): Gross = Controle (ativação + migração pré→controle) + Conta titular (Ativação Pós + Migração Pré→Pós) + BL Móvel; BL Fixa; TV. Dependente NÃO conta no Gross.
- Mudança na importação (shell.js `montarRitmo` e ritmo.html `lerPlanilha`): novos bits em `f` do registro: 16 = dependente (tipo contém "dependente"), 32 = BL Móvel (tipo "Ativação Internet", antes descartado). O Ritmo e a Comissão não mudam (esses registros têm `k` nulo ou continuam como antes). **A marcação só existe em bases reimportadas**: reenviar o acumulado do ano em Importar dados (Substituir tudo). Enquanto isso, o simulador avisa e oferece "Ajustes de contagem".
- Editáveis (no fundo, dentro de "Parâmetros e dados manuais"): lojas (ativa, cidade ≤70 mil, cabeada, layout), abastecimento por loja e mês (smartphones faturados), nota PEX por loja e ciclo, ajustes de Gross/BL/TV, metas por classe. Critério sem dado fica "Pendente" e não derruba a classe.
- Projeção: ritmo por dia útil (DU) do ciclo até a última venda, mantido até o fim do trimestre. Seletor Realizado/Projeção. Campo "Simular média final" por critério.
- Pendências: manual do PEX e planilha de acompanhamento (Luan vai enviar); regras de loja nova (Select garantida por 4 ciclos) e pagamento por classe/fator ainda não implementadas.
- Cache: config.js -32, shell.js?v=20.

## Versão 2026-11-23-33 — Classificação: lojas pré-cadastradas
- Cadastro de lojas (fundo da aba Classificação) ganhou Cidade, População urbana (preenche "cidade ≤ 70 mil" sozinho) e Layout com opção "Sem marcação de layout" (conta como não-novo). Padrões aplicados só enquanto não houver cadastro salvo: Alagoinhas (132.022, cabeada), Cruz das Almas (pequena, não cabeada), Ipirá (27.812, pequena, não cabeada), Serrinha (49.468, pequena, não cabeada), JJ Seabra/Senhor dos Passos/Shopping Avenida = Feira de Santana (565.121, cabeadas). Fonte: print do Luan em 23/11/2026.
- Aviso de "sem marcação de dependente/BL Móvel" agora é por ciclo (some quando o ciclo exibido tem registros marcados). Luan envia só o ciclo atual (01/09 em diante) em Importar dados, modo "Atualizar só os dias do arquivo".
- Cache: config.js -33.

## Versão 2026-11-23-34 — Classificação: foco em Prime + PEX
- Seletor "Mirar em" (Select/Prime/Elite, padrão Prime): cartões mostram a gordura acima da meta ou o que falta até a meta escolhida; selo mostra quais critérios estão abaixo do alvo. Meta de grupo = soma das metas das lojas ÷ nº de PDVs elegíveis (mesma conta de antes; escolha do Luan: "soma das metas"). BL/TV: vendas das lojas não cabeadas entram no resultado (como no manual), divisão pelas cabeadas.
- PEX: botão de envio da planilha RESULTADO_PEX.xlsx no fundo da aba. Lê Cód Loja, Cidade, Medição, Visitas, Atitude, Gestão, Identidade Visual, Geral (0–1 → ×100). Medição "Out_Nov_Dez_2026" ↔ ciclo de classificação Set–Nov (PEX = mês seguinte ao início do ciclo). Loja casa por código entre parênteses no nome da loja; sem código (Serrinha, XPTO1601) casa pela Cidade. Ipirá sem nota = fora da média. Valor manual vence a planilha. Guardado em CFG.pexImp (dataset `classificacao`). Pesos PEX do manual: Atitude 60%, Identidade Visual 30%, Gestão 10%.
- shell.js: ponte nova `__painel.xlsx()` (carrega SheetJS sob demanda). Cache: config.js -34, shell.js?v=21.
- Layout das lojas agora em dois campos editáveis no fundo: Tipo (Conceito, Básico, Smart, Padrão, Pop, Pocket, Antigo, Quiosque) e "Marcado no IW" (sim/não). Só conta como layout novo: tipo novo E marcado; quiosque fora do total. Padrões (Luan, 23/11): todas Conceito; marcadas = JJ Seabra, Senhor dos Passos, Cruz das Almas, Shopping Avenida; não marcadas = Alagoinhas, Ipirá, Serrinha → 4 de 7 = 57% (Prime pede ≥7 lojas e 60%, ou seja 5 de 7: falta marcar 1). Migração do campo antigo `layout` automática. Abastecimento segue manual (tabela por loja e mês no fundo); Luan vai definir como subir depois.

## v-35 — Classificação redesenhada
- Topo: placar de 6 critérios (✓/✕/pendente) + selo da classe projetada.
- "Meta Prime aplicada sobre o todo": Gross em destaque (meta do ciclo = soma das metas das lojas ×3, realizado, projeção, falta e quanto por dia útil, gordura), depois BL, TV, Abastecimento, PEX e Estrutural, com barra e simulador "+N".
- "Contribuição de cada loja": realizado/projeção vs meta da loja com barra verde/amarela/vermelha; BL/TV de loja não cabeada = "sem meta".
- Gross mês a mês: gráfico vs meta mensal + composição + tabela simples.

## v-36
- Classificação: não move mais vendedores entre lojas (regrasLoja ignorada aqui); vendas ficam na loja como vieram na base (ex.: Shopping Avenida). Ritmo Comercial segue com suas regras. Pendente: validar com extrato de comissão qual código comissionou cada venda.
- Pré não conta para nada (Ativação Pré = NAO CONSIDERAR). Migração Pré→Controle/Pós continua contando.

## v-37 — Detalhe por vendedor (Ritmo e Receita) + menu estilo app
- Ritmo Comercial e Receita ganharam as abas "Visão geral" | "Detalhe por vendedor" no canto superior. A visão geral não mudou.
- Detalhe por vendedor: escolhe mês, loja e vendedor; indicadores marcáveis; evolutivo de 12 meses com projeção (só após 1/3 do mês) e média da loja; cartões (total/projeção, variação mesmo período, vs média 3 meses, posição loja e grupo); alertas; tabela mês a mês.
- Motor único `VendEvo` embutido nos dois apps (bloco "Detalhe por vendedor: evolutivo mensal"; manter iguais).
- Ritmo: Gross = Controle+Conta+BL+TV; exclui fora do quadro. Receita: Controle, Pós, BL Fixa, TV, Outros + Multi (combo>0); gerentes excluídos.
- Shell: menu azul-marinho agrupado (Acompanhamento / Gestão), usuário no rodapé. Cache: config.js -37, shell.css?v=16, shell.js?v=22.
- Financeiro (DRE/Comissionamento) NÃO está aqui; arquivado à parte.

## v-38 — Aparelhos "Por indicador" + novo módulo Indicadores Gerenciais
- Aparelhos: nova aba "Por indicador" (De-Para: Aquisição Controle, Aquisição Pós, Pré, UP de Aparelho + Outros e Aparelho avulso), filtro de loja e meses, gráfico mensal empilhado (quantidade ou % do mês) e histórico. Sem abertura por plano (pedido do Luan). Fonte: base do Ritmo; shell.js (montarRitmo) passou a guardar o Tipo de Ativação dos aparelhos (coluna 8 de recs + lista `aptipos`); apIndDe() entrega só os aparelhos ao app. Aparelhos importados antes disso não têm tipo e aparecem como "Aparelho avulso": reenviar a base (Importar dados, "Atualizar só os dias do arquivo"): histórico do ano e depois o ciclo mais recente.
- Novo módulo "Indicadores Gerenciais" (apps/gerencial.html, menu Acompanhamento, só dono/administrador). Barra fixa no topo: loja, fonte (Vendas, Receita, Aparelho), indicador e mês. Cinco visões: Resumo executivo (realizado, projeção, meta, variações, participação por loja, todos os indicadores, leituras e alertas), Mapa das lojas (ranking com meta, mapa de calor loja × indicador, produtividade por vendedor ativo), Oportunidades (lacunas por meta, histórico e média do grupo, estimativa em R$, vendedores abaixo do próprio ritmo), Receita × volume (receita empilhada x gross, receita por venda, dispersão e tabela por loja) e Histórico anual (acumulado, tendência, cada loja ao longo do ano, quadro loja × mês).
- Dados: lê os datasets `ritmo`, `ritmo-cfg` (metas, HC) e `receita`. Cada fonte funciona sozinha; se faltar a Receita, a visão Receita × volume avisa. Projeção = realizado × dias úteis do mês ÷ dias úteis corridos (só aparece quando o fator é ≤ 3). Variação vs mês anterior compara o mesmo período; vs média usa os 3 meses fechados anteriores. Potencial em Oportunidades = maior das três lacunas por loja (não soma, para não contar em dobro).
- Cache: config.js -38, shell.js?v=23.

## v-39 — DRE (prévia) no Painel Unificado
- Novo app `apps/dre.html` (aba "DRE (prévia)", só dono/admin), dataset `dre` no Supabase (gravado via bridge `dreSalvar`).
- Receita 100% da base Controle Celular (margem de aparelho por % da marca: Apple 15%, Motorola 20%, demais 25%, Pré 10%, mín. R$ 25; comissão; chip). Sem rebate e sem extrato de comissão.
- Deduções: estorno 10% da receita bruta por PDV + DAS (comissão 11,2%, faturamento de aparelhos 6%, chip 6%) — todos editáveis em Parâmetros.
- Custos/despesas vêm da planilha de lançamentos (aba Lançamentos); linhas de receita/módulo (1.01/1.03/1.05/1.06/2.02) são ignoradas.
- Base: importar histórico e depois o ciclo (mesma regra do Ritmo; aplica regrasLoja).
- Validado em Ago/26: aparelhos R$ 212.305,72, chip R$ 23.200,00, despesas R$ 96.958,21.
- v-39 (ajuste): custos/despesas viram "custos mensais fixos" (DB.fixos) aplicados a TODOS os meses; só estorno e impostos variam. Edição fica na seção "alimentação de dados" no rodapé (botão mostrar/ocultar), com planilha modelo para baixar/importar, parâmetros e base. Abas Lançamentos/Parâmetros/Base removidas. Visual modernizado.
- v-39 (ajuste 2): DRE do mês com a tabela primeiro e gráficos abaixo; coluna 'Total do grupo' fixa à direita; Evolução anual com gráfico de margem (bruta/operacional/líquida) do grupo + marcação de lojas.
- v-39 (final): DRE com tópicos recolhíveis (clique no tópico ou em Expandir/Recolher detalhes); padrão = só tópicos principais.

- v-40 (08/12): Aparelhos — le o Resumo Executivo (Tabela/Boost, Single=Controle, Combo=Multi) e soma o Resumo 4 ao 3; "Boost a confirmar" quando falta linha de Boost; avisos de oferta/campanha vencida; Swarovski separado do Edge 70 512GB; Jovi/Moto reconhecidos. BoGo Jovi 08/12-06/01 na campanha Natal (importar pelo Painel, nunca no GitHub).

- v-41 (11/12): Aparelhos — Visão geral reorganizada (Análise do mês só de aparelho com Receita/Qtd/Ticket, variações sobre a projeção, tabelas e rankings fechados, chip por último); Por indicador moderno (composição, mapa loja x indicador, comissão + comissão res só dono/admin via window.__REC no shell.js); Capital parado com aparelhos parados e >90 dias. Receita — seção "Receita por grupo" (BL, Controle total, Conta e serviços, UP, Outros) com detalhe por tipo. Ritmo — "Abertura por indicador" é a 1ª visão (fechada) e o atingimento por loja/indicador saiu. Gerencial — oportunidades por loja (meta/histórico/grupo) e "vendedores com maior queda" em destaque. Receita corrigida (chave sem NTC/ICCID; lê a aba com colunas da operadora).
- v-42 (11/12): Gerencial > Oportunidades redesenhada: destaque da maior oportunidade, seletor (Potencial / Meta / Voltar à média / Média do grupo), cartão por loja em ordem de prioridade com barra única e as 3 lacunas em etiquetas.
- v-43 (11/12): Receita — "Receita por grupo" virou o Balizador de receita no topo (logo após o Resumo): os controles Indicador (Tipo de ativação/Agrupado) e Multi saíram da barra de filtros e ficam nele (valem para a página toda); cartões compactos, evolução mensal em bloco recolhível; grupos respeitam as marcações de Multi.
- v-44 (11/12): Receita — Balizador: os cartões de grupo (Todos, BL, Controle total, Conta, Serviços, UP, Outros) são o filtro da página inteira (clicou, tudo reflete); Conta (Pós, dependentes, migração Pré-Pós) separada de Serviços (serviços gerais); detalhe por tipo agora vem pelo toggle Tipo de ativação. Aparelhos > Comissão usa os mesmos 6 grupos.
- v-45 (21/12): Ritmo — corrigido clique que não abria cada indicador na Abertura por indicador (estado inicial fechado).
