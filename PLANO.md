# Plano do projeto: The Isle Tracker

Data: 3 de dezembro de 2026. Situação: fase 2 pronta para testar no jogo.

## Resumo

1. **Fase 0:** conferir os dados do jogo.
2. **Fase 1:** mostrar sua posição no mapa.
3. **Fase 2:** colocar um minimapa por cima do jogo.
4. **Fase 3:** ver seus amigos.
5. **Fase 4:** acompanhar a posição ao vivo, com autorização do dono do servidor.
6. **Fase 5:** publicar, se você quiser.

A posição no mapa já foi conferida no jogo em um lugar.

## 1. Objetivo

Criar um app para Windows que mostra sua posição no mapa Gateway do The Isle: Evrima.
Depois, o app mostra também seus amigos.
Por último, ele acompanha a posição de forma contínua nos servidores que autorizarem.

## 2. O que entra e o que não entra

**Entra:**

- Mapa Gateway com zoom e arrastar.
- Sua posição, sua direção e o caminho percorrido.
- Zonas (migração, patrulha e santuário), com filtros.
- Lugares com animais para comer, plantas, água, lama, sal e perigos, com filtros.
- Lista dos lugares mais perto de você.
- Marcadores pessoais e um destino, com distância e direção.
- Janela pequena por cima do jogo (overlay).
- Grupo de amigos por código.
- Modo ao vivo pelo servidor, com autorização do dono.

**Não entra, para não arriscar banimento nem virar trapaça:**

- Ler a memória do jogo ou colocar código dentro dele.
- Espiar o tráfego de rede do jogo.
- Apertar teclas ou clicar pelo jogador.
- Mostrar jogadores que não aceitaram compartilhar a posição.

**Fica para depois:** ler a coordenada direto da tela (OCR), celular, Linux e outros mapas.

## 3. Como a posição chega ao app

| Modo | Como funciona | Fase |
|---|---|---|
| **Copiar** | Você aperta Tab e clica em "Asset Location". O app lê o texto copiado. | 1 |
| **Grupo** | O app envia sua última posição para os amigos do grupo. | 3 |
| **Ao vivo** | Um programa na máquina do servidor do jogo lê as posições pelo RCON, o canal oficial de administração. | 4 |

No modo Copiar, o ponto só muda quando você clica de novo.
A coordenada não traz direção. O app calcula a direção com os dois últimos pontos.

## 4. Tecnologia

| Parte | Escolha | Motivo |
|---|---|---|
| App | Electron + TypeScript | Lê a cópia em segundo plano e fica por cima do jogo. Usa o Node, que já está no seu PC. |
| Mapa | Leaflet | Feito para mapas com zoom e marcadores. Licença livre. |
| Testes | Vitest | Simples e combina com TypeScript. |
| Grupos | Supabase | Login, banco de dados e envio em tempo real no mesmo lugar. |
| Agente do servidor | Node | Mesma linguagem do app. |

Python, Rust e as ferramentas de desenvolvimento .NET não estão instalados no seu PC. Por isso não os escolhi.

**Por que não copiar um projeto pronto:** existem apps parecidos no GitHub.
Os que olhei não têm licença clara ou são fechados, então não é seguro reaproveitar o código.

### Organização das pastas

```text
src/core/       lê a coordenada, converte para o mapa, calcula a direção
src/main/       janelas, atalhos e leitura da cópia
src/renderer/   mapa e botões
data/           imagem do mapa, calibração e pontos de interesse
server-agent/   programa do modo ao vivo (fase 4)
tests/          testes
```

`src/core` não depende do jogo nem do Electron. Assim dá para testar essa parte sozinha.

## 5. Fases

O tamanho compara as fases entre si: P (pequena), M (média) e G (grande).

### Fase 0: conferir os dados do jogo (P)

Depende de você, porque precisa do jogo aberto.

- [x] Copiar uma coordenada e colar aqui, sem mudar nada.
- [ ] Anotar 8 coordenadas em lugares fáceis de achar no mapa, bem espalhados.
- [ ] Andar em uma direção conhecida e ver qual número muda.
- [ ] Ler o contrato (EULA) na página do jogo na Steam e as regras do seu servidor.
- [x] Escolher a imagem do mapa (a do Bosch Island, versão 0.21.7).

Os 8 lugares servem para a calibração, que é alinhar as coordenadas com a imagem do mapa.
Usamos 5 para alinhar e guardamos 3 para medir o erro.

**Pronta quando:** soubermos o formato, a unidade e o sentido de cada número.

### Fase 1: protótipo no modo Copiar (M)

- [x] Ler a coordenada copiada e ignorar qualquer outro texto.
- [x] Converter a coordenada em um ponto no mapa.
- [x] Mostrar posição, direção e caminho.
- [x] Marcar lugares e salvar no PC.
- [x] Escolher um destino e ver o caminho, no app e no minimapa.
- [x] Fazer o caminho desviar de montanhas e pedras grandes, pela cor do mapa.
- [ ] Conferir no jogo se o caminho dá para andar (ele não conhece barrancos nem paredes).
- [x] Mostrar zonas e lugares com filtros, e os mais perto.
- [x] Trazer zonas e lugares prontos.
- [x] Colocar a imagem do mapa.
- [x] Conferir a posição com uma coordenada real (rio de Mudflats, 3 de dezembro de 2026).
- [x] Conferir o santuário de Mudflats: o ponto caiu dentro dele.
- [ ] Conferir mais 2 lugares longe desse, para medir o erro.

**Pronta quando:**

- O ponto aparece em menos de 1 segundo depois da cópia.
- O erro fica abaixo de 50 metros nos 3 lugares guardados na fase 0.

### Fase 2: overlay por cima do jogo (M)

- [x] Minimapa pequeno e transparente.
- [x] Cliques atravessam o minimapa e chegam ao jogo (falta conferir no jogo).
- [x] Atalhos para trocar entre app e minimapa e dar zoom (falta conferir no jogo).
- [x] Escolher em qual tela o minimapa aparece, com botões e atalho.
- [x] Marcar animais e itens sem sair do jogo (Ctrl+Alt+A e uma letra).
- [x] Mapa desenhado próprio, com correções feitas à mão, como fundo principal (vai junto no Git).
- [x] Tirar os pontos prontos que caem no meio do oceano.
- [x] Lembrar tamanho, posição e transparência.

**Pronta quando:** você jogar 30 minutos em janela sem borda sem o overlay atrapalhar.

### Fase 3: grupos (M)

- [ ] Criar grupo e entrar com um código difícil de adivinhar.
- [ ] Ver a última posição de cada amigo e há quanto tempo ela chegou.
- [ ] Botão para parar de compartilhar.
- [ ] O criador do grupo pode remover pessoas.
- [ ] Apagar posições sem atualização há 30 minutos.

**Pronta quando:** dois PCs se veem, e alguém de fora do grupo não consegue ler nada.

### Fase 4: modo ao vivo pelo servidor (G)

Só começa com um servidor seu ou a autorização de um dono.

- [ ] Programa que consulta o RCON a cada 5 segundos, para começar.
- [ ] Ligar cada jogador à conta Steam dele, por login.
- [ ] Enviar a cada pessoa só a posição dela e a do grupo dela.
- [ ] Servidor falso para testar sem o jogo.
- [ ] Reconectar sozinho se a conexão cair.

A senha do RCON fica só na máquina do servidor, porque o RCON envia tudo sem criptografia.

**Pronta quando:** rodar 2 horas em um servidor real sem travar e sem mostrar jogadores de fora do grupo.

### Fase 5: publicar (P)

Só se você quiser abrir para outras pessoas.

- [ ] Instalador e atualização automática.
- [ ] Página com instruções e aviso de privacidade.
- [ ] Resolver o direito de uso da imagem do mapa.

## 6. O que já descobrimos

| Assunto | O que encontramos | Certeza |
|---|---|---|
| Formato da coordenada | `-123,456.789, 123,456.789, 12,345.6`, segundo o VulnonaMAP | Alta: conferido com `157,794.878, -308,807.261,  20,232.441`; a altura tem 3 casas |
| Ordem dos números | X, Y, altura, segundo um projeto aberto | Média |
| Unidade | Provavelmente centímetros: no VulnonaMAP, 58.000 unidades equivalem a uns 580 metros | Média: outro trecho da página parece dizer algo diferente |
| Resposta do RCON | Nome, ID, posição X/Y/Z, espécie, crescimento, vida, energia, fome e sede | Média: vem do código de um projeto, sem exemplo real |
| RCON com todos os jogadores | Uma consulta traz todos os que já nasceram no mapa | Média: ninguém mostrou um teste |
| Zonas | 44 zonas e 15 nomes do Bosch Island 1.0.342 | Média: mapa 0.21.7 |
| Animais, sal, água e lama | Copiados do islemaps.com em 3 de dezembro de 2026 | Baixa para animais: o site avisa que devem estar desatualizados |
| Sentido da coordenada | X cresce para o sul e Y para o leste, no Bosch e no islemaps.com | Alta: o ponto caiu ao lado do rio certo |
| Onde os animais nascem | Jogadores dizem coisas diferentes: lugares fixos, zonas de migração ou perto de carnívoros com fome | Baixa: trate os pontos como prováveis |
| Limite de consultas do RCON | Não encontramos | Desconhecida |
| Regra oficial sobre mapas externos | Não encontramos | Desconhecida |

## 7. Riscos

| Risco | O que pode acontecer | O que vamos fazer |
|---|---|---|
| Vírgula e ponto trocados | No Windows em português, o app pode ler o número errado | Usar sua cópia real e testar os dois formatos |
| Regras do jogo ou do servidor | O jogador pode ser punido | Usar só os modos da seção 3 e avisar para conferir as regras |
| Imagem do mapa | A arte pertence ao estúdio do jogo, e o VulnonaMAP não dá nem nega permissão | Usar só para você; o Git ignora `data/bosch` e `data/islemaps`; pedir permissão antes de publicar |
| Atualização do jogo | O formato ou o mapa pode mudar | Guardar formato e calibração em arquivos fáceis de trocar |
| Resposta longa do RCON | Ela pode chegar em pedaços e perder jogadores | Juntar os pedaços e testar com muitos jogadores |
| ID do jogador | O RCON pode informar um ID da Epic em vez do Steam | Conferir em um servidor real antes de fazer o login |
| Licença do código de RCON | Um projeto usa a licença AGPL: se copiarmos, podemos ter que abrir o nosso código | Escrever a nossa versão, sem copiar |
| Privacidade da cópia | O app vê tudo o que você copia | Usar só textos que parecem coordenada; não guardar nem enviar o resto |

## 8. Decisões que faltam

Enquanto você não decidir, sigo com o padrão.

| Pergunta | Padrão |
|---|---|
| O app é só para você e amigos, ou será público? | Só você (decidido) |
| Você tem um servidor ou conhece um dono? | Não; a fase 4 espera |
| Qual o idioma do app? | Português, com inglês depois |

## 9. Próximo passo

1. Você confere mais 2 lugares longe do rio de Mudflats.
2. Você joga 30 minutos com o minimapa.

## Fontes

- [IsleMaps](https://www.islemaps.com/), de Pont & Emeara: animais, sal, água, lama, estruturas e fundos antigos
- Bosch Island 1.0.342, de GoryHoles, instalado no PC: imagem do mapa, zonas e nomes
- [VulnonaMAP](https://vulnona.com/game/map/): formato, escala e condições de uso
- [isle-overlay](https://github.com/aguirretim/isle-overlay): leitura da coordenada e janela sem borda
- [The-Isle-Overlay](https://github.com/hartwin-journey/The-Isle-Overlay): origem do mapa e limites de segurança
- [the-isle-Map-Overlay](https://github.com/sayajinpt/the-isle-Map-Overlay): uso da página ao vivo do Bosch Island
- [the-isle-evrima-minimap](https://github.com/TheIsleEVRIMA/the-isle-evrima-minimap): grupos e leitura da posição
- [theislercon](https://github.com/butt4cak3/theislercon): resposta do RCON (licença AGPL-3.0)
- [TheIsleEvrimaRcon](https://github.com/aerond7/TheIsleEvrimaRcon): RCON sem criptografia (licença MIT)
- [Lista de comandos RCON](https://xgamingserver.com/tools/the-isle/rcon-commands): consulta de todos os jogadores
- [IsleMap: como usar](https://islemap.org/how-to): agente do servidor e modos de posição
