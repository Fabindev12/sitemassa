# Orbital

Radar de lançamentos espaciais em português, com contagem regressiva, busca, filtro por agência e detalhes de missão.

Rode `npm start` nesta pasta com Node.js 22.21 ou mais recente. O servidor escuta na porta 3000 ou no valor da variável `PORT`.

`GET /api/launches` retorna até 30 missões futuras, com os campos `missions`, `source` e `updatedAt`. A fonte é a [Launch Library 2](https://thespacedevs.com/llapi). O servidor mantém a resposta em memória por 15 minutos e usa a última cópia salva se a fonte falhar. Os horários são exibidos em UTC.

Foto de capa de um Falcon 9, obtida via The Space Devs.
