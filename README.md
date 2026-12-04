# TheIsleTracker

The Isle (game) tracker.

App para Windows que mostra sua posição no mapa Gateway do The Isle: Evrima.
Você copia a coordenada no jogo, e o app mostra onde você está, o que tem perto e como chegar a um lugar.

## O que ele faz

- **Sua posição** no mapa, com a direção e o caminho que você fez.
- **Zonas** de migração, patrulha e santuário. Migração (amarelo) e santuários (verde) aparecem em destaque, com o nome.
- **Lugares** com animais, água, lama, sal e estruturas, com filtros.
- **Mais perto:** o lugar mais próximo de cada tipo e a distância até ele.
- **Seus lugares:** marque onde você está, e o app guarda no PC.
- **Caminho:** escolha um destino, e o app desenha uma rota que evita mar, rios e montanhas.
- **Minimapa** por cima do jogo, na tela que você escolher.

## O que precisa

- Windows 10 ou 11.
- [Node.js](https://nodejs.org/) 22, 24 ou 26.
- O jogo em **tela cheia em janela**. Na tela cheia comum, o minimapa pode não aparecer por cima.

## Instalar

```powershell
git clone git@github.com:brlebtag/TheIsleTracker.git
cd TheIsleTracker
npm install
```

## Abrir

```powershell
npm start
```

Na primeira vez, o `npm start` baixa o Electron, então demora um pouco mais.

## Usar

### Mostrar sua posição

1. No jogo, aperte **Tab**.
2. Clique em **Asset Location**. O jogo copia a sua coordenada.
3. O app lê a coordenada sozinho e mostra você no mapa.

A posição só muda quando você copia de novo.

### Ir até um lugar

1. Clique em um ícone, em uma zona ou em qualquer ponto do mapa.
2. Clique em **Ir para cá**.
3. Siga a linha rosa, no app ou no minimapa.

Você também pode clicar em um item da lista **Mais perto de cada tipo**. Para atualizar o caminho, copie sua posição de novo no jogo.

### Minimapa

Minimize o app, e o minimapa aparece por cima do jogo. Os cliques passam por ele e chegam ao jogo.

No painel, em **Tela do minimapa**, escolha a tela em que você joga. Em **Minimapa**, você muda o tamanho, a visibilidade, o formato e o lugar.

### Atalhos

| Teclas | O que fazem |
|---|---|
| Ctrl+Alt+M | Trocar entre o app e o minimapa |
| Ctrl+Alt+N | Mudar o minimapa de tela |
| Ctrl+Alt+PageUp | Aproximar o minimapa |
| Ctrl+Alt+PageDown | Afastar o minimapa |

Os atalhos funcionam com o jogo na frente. Se outro programa já usar algum deles, o app avisa no painel.

## Mapa e dados prontos

O **mapa desenhado** vem junto com o projeto, em `data/mapa-desenhado.png`. Ele tem cores lisas: oceano, rios e lagos, areia, pedra, mata, campo, pontes, vulcão e porto. Com ele, o app já abre com o mapa, e o caminho desvia da água e das montanhas.

A foto do mapa e os dados prontos (zonas, animais, água, lama e sal) **não vêm neste repositório**. Eles pertencem a terceiros, que não deram permissão para publicar. Sem eles, o app funciona com o mapa desenhado, mas sem zonas nem pontos prontos.

Para usar, coloque os arquivos nestas pastas e rode `npm start` de novo:

| Arquivo | Conteúdo |
|---|---|
| `data/bosch/evrima-map-gateway-v0.21.7.webp` | Foto do mapa (segunda opção de fundo) |
| `data/bosch/map-tracker-data.js` | Zonas e nomes dos lugares |
| `data/islemaps/pontos.json` | Animais, sal, estruturas e nomes das águas |
| `data/islemaps/agua.png` e `lama.png` | Onde há água e lama |

O `.gitignore` deixa essas pastas fora do Git, para não serem enviadas por engano. Pontos prontos e pinturas de água, lama e estruturas que caem no meio do oceano são descartados ao montar o app.

### Corrigir o mapa desenhado

O desenho sai da foto do Bosch, e o que a cor não acerta é corrigido à mão:

1. Rode `npm run comparar` e abra `http://localhost:5178`. A foto e o desenho aparecem lado a lado.
2. Escolha **Riscar** e desenhe por cima do erro. Uma linha vira um traço; um risco fechado vira uma área.
3. Escreva na anotação o que deve estar ali, como "rio", "terra", "ponte" ou "porto".
4. Clique em **Atualizar desenho** para ver o resultado.

As correções ficam em `data/correcoes-mapa.json`. Para gerar o desenho sem a ferramenta, rode `npm run desenhar`. Ele precisa da foto em `data/bosch`.

## Onde ficam seus dados

Na pasta `%APPDATA%\the-isle-tracker`:

- `lugares.json`: os lugares que você marcou.
- `minimapa.json`: os ajustes do minimapa.

## Segurança e regras

O app é um programa separado do jogo. Ele **não** lê a memória do jogo, não entra nele e não aperta teclas por você. Ele só lê o texto que você copia.

Mesmo assim, cada servidor tem as suas regras. Confira se o seu permite mapas externos.

## Limites

- A posição só atualiza quando você copia a coordenada.
- O caminho não conhece barrancos, paredes nem a altura do terreno.
- Os animais prontos podem estar desatualizados.
- Só funciona no mapa Gateway.

## Para quem vai mexer no código

```powershell
npm test
```

```powershell
npm run check
```

```powershell
npm run smoke
```

- `npm test` roda os testes do código.
- `npm run check` confere os tipos do TypeScript.
- `npm run smoke` abre o app com janelas invisíveis e confere as telas.
- `npm run desenhar` gera o mapa desenhado a partir da foto e das correções.
- `npm run comparar` abre a ferramenta de comparar e corrigir o mapa.

O plano do projeto, com o que já foi feito e o que falta, está em [PLANO.md](PLANO.md).

## Licença

[MIT](LICENSE)
