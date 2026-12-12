# Progresso e checkpoint

> Checkpoint de **01/11/2026** (atualizado em 11/11/2026). O site está no ar no GitHub Pages, publicado a partir da `main`: `https://pedronoveseis.github.io/Nobredo.dev/`.
> Arquivo público (repositório público). A arquitetura atual está em `docs/arquitetura.md`.

## 1. Onde estamos

| Item | Estado |
|---|---|
| Site estático em `site/` (HTML + CSS + JS puro, sem build) | No ar |
| Bloco de palavras que vira VOCE em 21/11 00h (onda, estilo lego); bordas retas (`empacotar`), curva `f^1,2`, fonte 70% | Implementado; a transformação toca na primeira visita depois de 21/11 00h (marca no `localStorage`). No ar desde 01/11 (`0ea4a8f`), conferido no celular |
| Janela da animação | 01/11/2026 00h até 21/11/2026 00h (-03:00) |
| Relógio | "Falta(m)" até 21/11 00h; depois "Juntos há", 30 dias em 21/11 |
| Ruído (palavras de 4 letras) | ~940 palavras importadas e filtradas; some em 21/11 00h |
| Brand book | Cores e fonte aplicadas (fundo `#5D5048`, texto `#EFDEB3`, timer e forma `#E8B83F`, Agilera) |
| Conteúdo pessoal | Texto simples em `site/assets/pessoais.txt` e `palavra-final.txt` |
| Flores (branch `flores`, ainda não na `main`) | VOCE sai em 12/12, flores germinam até 29/12 00h, grama e luzinhas, cores chapadas; nuvens sem palavras; aguardando validação com vídeo e prints |
| Testes | 68, rodam no deploy (`node --test tools/*.test.mjs`) |

## 2. Linha do tempo das decisões
1. **Rodadas 1 a 5:** backend Ktor + SQLite + admin. Descartado.
2. **Rodada 6:** site estático no Netlify. Descartado.
3. **Rodada 7:** GitHub Pages e a mecânica de palavras que se encaixam. O código antigo ficou em `_arquivo/` e foi removido em 31/10 (está no histórico).
4. **Rodadas 8 e 9:** ruído de 4 letras, janela 01/11 a 21/11 e conteúdo pessoal **cifrado** com chave no `#` do link.
5. **31/10:** a cifra saiu. Palavras em texto em `site/assets/`, link sem `#` (o autor avalia que ela não vai abrir o código). Saíram também `cripto.js`, `cifrar.mjs` e o preview.
6. **01/11:** o VOCE se lia no dia 15 e 17 (curva lenta e manchas não bastaram). Troca por **bloco que vira VOCE** só em 21/11 00h; fonte da forma menor (70%).
7. **31/10:** forma toda dourada, curva suave (`f^1,2`), palavras só surgem ao encaixar, bordas retas, Agilera no ruído.

## 3. Aprendizados
- Em site estático com repositório público, tudo que está nos arquivos é legível. Aceito aqui como trade-off consciente; o histórico do Git guarda versões antigas.
- A forma só se lê bem com **muitas palavras curtas**; palavras longas ("serendipidade") forçam a fonte a diminuir. A repetição da lista em `pessoais.txt` dá detalhe às letras.
- Engrossar demais a máscara (0,16) deixa o C e o E ilegíveis; 0,09 funciona.
- A Agilera tem ligaduras e fica menos legível em corpo pequeno: fica no ruído e no relógio, não no VOCE.
- Palavras de dicionário exigem triagem; a lista de exclusão está em `tools/bloqueadas.txt`.
- O ambiente `github-pages` guarda uma regra de branches autorizadas, e `actions/configure-pages` exige Settings → Pages → Source: GitHub Actions.
- No zsh interativo `#` não é comentário: não colar comandos com `# ...`.

## 4. Pendências
- Logotipo "nobredo": descartado pelo autor. O ruído de 4 letras (`ruido.js`, `importar-ruido.mjs`, `bloqueadas.txt`) foi retirado na branch `flores`.
- Link já enviado: `https://pedronoveseis.github.io/Nobredo.dev/`. Site conferido no ar em 01/11 (iPhone 12 simulado).
- Decidir se `?data=` e `?reset=1` saem depois de 21/11.
- Opcional: aumentar `ESCALA_FORMA` no celular em retrato (o autor achou bom como está).

## 5. Como operar
```sh
python3 -m http.server 8080 --directory site   # ver localmente; ?data=2026-11-20T12:00:00-03:00
node --test tools/*.test.mjs                   # testes
```
Para mudar o conteúdo: edite `site/assets/pessoais.txt` e `palavra-final.txt`, faça commit e push na `main`; o deploy leva cerca de um minuto.

## 6. Próximos marcos
| Data | O que acontece |
|---|---|
| 01/11 | Animação começa; as primeiras palavras se encaixam por volta das 4h |
| Até 20/11 | Ajustes finais (celular, logotipo) |
| 21/11 00h | Forma completa, ruído some, relógio vira "Juntos há 30 dias" |
| Depois | Decidir o destino do site e retomar o app KMP |

## Nuvens, tempo e sol (todos na `main`, 11/11/2026)
- **Nuvens:** o ruído (4 letras) voa e forma nuvens de círculos (referência CodePen "Rainy cloud"), com uma palavra de ruído no centro, por cima das palavras pessoais e do relógio (segundo canvas `#ceu`). Intro só na primeira visita (`nobredo-viu-nuvens`; `?reset=1` apaga). As nuvens saem antes de 21/11 (gancho `FIM_NUVENS`, ainda a definir).
- **Tempo no Rio:** Open-Meteo, sem chave; cobertura, vento, dia/noite e chuva mexem nas nuvens. Detalhes em `docs/arquitetura.md` (5a).
- **Sol:** de 11/11 08h a 15/11 00h o bloco vira um disco de anéis concêntricos de palavras douradas que gira, com raios de luz (sem palavras); depois gira até a onda de 21/11 00h levar tudo ao VOCE. Detalhes em `docs/arquitetura.md` (4a). Parâmetros de teste: `?sol=0`, `?data=`, `?acelerar=`, `?giro=`.
