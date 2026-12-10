# 📋 Kanban Web

[![testes-e-deploy](https://github.com/AdryannSilvaa/kanban-web/actions/workflows/pages.yml/badge.svg)](https://github.com/AdryannSilvaa/kanban-web/actions/workflows/pages.yml)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

Quadro Kanban feito com **HTML, CSS e JavaScript puro**, sem frameworks e sem dependências.

🔗 **Demonstração:** https://adryannsilvaa.github.io/kanban-web/

![Captura de tela](docs/screenshot.png)

## ✨ Funcionalidades

- Três colunas (**A fazer**, **Em andamento**, **Concluído**) com contador
- **Arrastar e soltar** entre colunas e para reordenar
- Acessível pelo teclado: com o cartão focado, use **← →** para mudar de coluna, **Enter** para editar e **Delete** para excluir
- Prioridade (baixa, média, alta), **prazo** com destaque de tarefas atrasadas e **tags**
- Busca por título, descrição ou tag, filtro por prioridade e ordenação por prioridade/prazo
- Painel com estatísticas e barra de progresso
- **Tema claro/escuro**, que respeita a preferência do sistema
- **Exportar/importar** o quadro em JSON, com validação dos dados importados
- Dados salvos no `localStorage` do navegador

## 🧱 Arquitetura

```
index.html          # marcação e <template> do cartão
css/style.css       # layout com CSS Grid, variáveis CSS para os temas
js/board.js         # regras de negócio — funções puras e imutáveis, sem DOM
js/storage.js       # persistência no localStorage (tolerante a falhas)
js/app.js           # interface: renderização, eventos, drag & drop
tests/board.test.js # testes unitários com o test runner nativo do Node
```

Separar as **regras de negócio** (`board.js`) da **interface** (`app.js`) permite testar toda a lógica com `node --test`, sem navegador. Cada operação retorna um novo objeto em vez de alterar o anterior, o que deixa o fluxo de dados previsível.

## ▶️ Como rodar

Por usar módulos ES, abra com um servidor local:

```bash
npx serve .          # ou: python -m http.server
```

## 🧪 Testes

```bash
npm test
```

O GitHub Actions roda os testes e, se passarem, publica o site no **GitHub Pages**.

## Licença

MIT
