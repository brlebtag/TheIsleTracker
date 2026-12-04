# TheIsleTracker

The Isle (game) tracker.

App para Windows que mostra sua posição no mapa Gateway do The Isle: Evrima.
Você copia a coordenada no jogo, e o app mostra onde você está, o que tem perto e como chegar a um lugar.

## O que ele faz

- **Sua posição** no mapa, com a direção e o caminho que você fez.
- **Zonas** de migração, patrulha e santuário.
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

A imagem do mapa e os dados prontos (zonas, animais, água, lama e sal) **não vêm neste repositório**. Eles pertencem a terceiros, que não deram permissão para publicar.

Sem esses arquivos, o app funciona, mas mostra só uma grade. Sua posição, seus lugares e o caminho continuam funcionando.

Para usar, coloque os arquivos nestas pastas e rode `npm start` de novo:

| Arquivo | Conteúdo |
|---|---|
| `data/bosch/evrima-map-gateway-v0.21.7.webp` | Imagem do mapa |
| `data/bosch/map-tracker-data.js` | Zonas e nomes dos lugares |
| `data/islemaps/pontos.json` | Animais, sal, estruturas e nomes das águas |
| `data/islemaps/agua.png` e `lama.png` | Onde há água e lama |
| `data/islemaps/icones/` | Desenhos dos ícones |

O `.gitignore` deixa essas pastas fora do Git, para não serem enviadas por engano.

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

O plano do projeto, com o que já foi feito e o que falta, está em [PLANO.md](PLANO.md).

## Licença

[MIT](LICENSE)
