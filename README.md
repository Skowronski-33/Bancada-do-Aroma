# Bancada do Aroma

Sistema de controle de estoque, receitas e produção para negócios artesanais de sabonetes e velas. Feito para uso pessoal (1 a 3 usuárias), com hospedagem local de baixo custo e acesso via PWA no computador e no celular.

## O que o sistema faz

- **Insumos**: cadastro com categoria, unidade de estoque vs. unidade de uso, custo, estoque mínimo e observações sensoriais (cor, brilho, aroma).
- **Receitas**: paramétricas por base, volumétricas com blends e subpreparações, mistura seca fracionada ou líquida espumante — com escala automática de rendimento (produzir um lote maior ou menor sem perder as proporções).
- **Produção**: fluxo em duas etapas (criação debita insumos em transação atômica → liberação credita o produto com o rendimento real, considerando sobra ou perda).
- **Produtos e kits**: produtos simples ou compostos (kits montados ou virtuais), com conteúdo líquido, capacidade de embalagem e volume de envase controlados separadamente.
- **Vendas**: itens de venda com baixa automática de estoque, respeitando o modo do kit.
- **Custos e preços**: simulação de custo variável escalado e custo total com rateio, formação de preço por markup, margem ou margem com impostos.
- **Anotações sensoriais e combinações**: espaço para testar misturas de essências antes de virarem receita oficial.

O desenho completo de requisitos funcionais e não funcionais está no [documento de especificação](https://claude.ai/artifact/4d8977be-30dd-4065-a6ba-968212050083).

## Stack

- **Backend**: Node.js + Express (API REST)
- **Banco de dados**: SQLite (arquivo único, fácil de copiar em backup)
- **Frontend**: PWA responsiva (instalável na tela inicial do celular)
- **Hospedagem**: pensada para rodar localmente em um celular Android (Samsung Galaxy J8) via Termux, acessível pela rede Wi-Fi de casa (ou via Tailscale/Cloudflare Tunnel fora de casa)

## Rodando localmente (PC, para desenvolvimento)

```bash
cd backend
npm install
npm run dev     # com reload automático (nodemon)
# ou
npm start        # produção, sem reload
```

O banco SQLite é criado automaticamente na primeira execução, em `backend/database.sqlite`.

## Hospedagem no celular (Samsung Galaxy J8, via Termux)

Guia completo em [`docs/hospedagem-j8.md`](docs/hospedagem-j8.md). Resumo do fluxo:

1. Instalar o Termux (pela F-Droid) e o complemento Termux:Boot.
2. Instalar Node.js, SQLite, git e rclone dentro do Termux.
3. Copiar/clonar o projeto para o celular e instalar as dependências.
4. Rodar `scripts/termux/start-servidor.sh` para subir o servidor com wake-lock.
5. Colocar esse mesmo script em `~/.termux/boot/` para ele subir sozinho após reiniciar o aparelho.
6. Reservar o IP do celular no roteador (DHCP reservation) para o endereço nunca mudar.
7. Configurar `scripts/termux/backup.sh` com cron para backup diário do banco no Google Drive.

Os scripts prontos estão em [`scripts/termux/`](scripts/termux/).

## Status do projeto

Em desenvolvimento, seguindo a ordem de prioridade definida no documento de requisitos:

1. Autenticação, perfis e permissões
2. Insumos e movimentações de estoque
3. Receitas e escala de lote
4. Produtos, kits e insumos de embalagem
5. Produção (transação atômica, etapas, rendimento real)
6. Estoque de produto e vendas
7. Módulo de custo e formação de preço
8. Demais funcionalidades (consultas, relatórios, rótulos, etc.)

## Licença

Projeto de uso pessoal/familiar — sem licença de distribuição definida.
